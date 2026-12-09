import express from 'express';
import cookieParser from 'cookie-parser';
import { createHash, randomBytes } from 'node:crypto';
import { createPayments } from './payments.js';
import { createBookings } from './bookings.js';
import { normalizeEmail, normalizePhone, passwordAllowed, hashPassword, verifyPassword } from './credentials.js';

const minute = 60_000;
const sessionLifetime = 7 * 24 * 60 * minute;
const sessionCookie = 'ih_session';

const opaqueToken = () => randomBytes(32).toString('base64url');
const digest = value => createHash('sha256').update(value).digest('hex');
const failure = (res, status, message) => res.status(status).json({ message });

export function createApp({ db, origin, secure = false, gateway, webhookSecret, now = Date.now }) {
  const app = express();
  app.disable('x-powered-by');
  const users = db.collection('users');
  const sessions = db.collection('sessions');
  const limits = db.collection('auth_limits');
  const payments = createPayments(db, gateway, webhookSecret, now);
  const cookie = { httpOnly: true, secure, sameSite: 'lax', path: '/' };
  const cookieId = (req, name) => {
    const value = req.cookies[name];
    return typeof value === 'string' && /^[\w-]{43}$/.test(value) ? digest(value) : null;
  };

  app.post('/api/webhooks/razorpay', ...payments.webhook);
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
      (req.get('Origin') !== origin || req.get('X-IRON-HEART-CSRF') !== '1')) {
      return failure(res, 403, 'Request origin could not be verified.');
    }
    next();
  }, express.json({ limit: '16kb' }), cookieParser());

  async function rateLimit(res, scope, key, maximum, windowMs) {
    const end = (Math.floor(now() / windowMs) + 1) * windowMs;
    const id = digest(JSON.stringify([scope, key, end]));
    const count = await limits.findOneAndUpdate({ _id: id }, {
      $inc: { count: 1 }, $setOnInsert: { deleteAt: new Date(end) },
    }, { upsert: true, returnDocument: 'after' });
    if (count.count <= maximum) return true;
    res.set('Retry-After', String(Math.max(1, Math.ceil((end - now()) / 1000))));
    failure(res, 429, 'Too many requests. Please wait and try again.');
    return false;
  }

  function profile({ email, name, avatarUrl, phone }) {
    return { email: email ?? null, name, avatarUrl, phone: phone ?? null };
  }

  async function startSession(req, res, user) {
    await sessions.deleteOne({ _id: cookieId(req, sessionCookie) });
    const token = opaqueToken();
    await sessions.insertOne({ _id: digest(token), userId: user._id, deleteAt: new Date(now() + sessionLifetime) });
    res.cookie(sessionCookie, token, { ...cookie, maxAge: sessionLifetime }).json({ user: profile(user) });
  }

  async function currentUser(req) {
    const session = await sessions.findOne({
      _id: cookieId(req, sessionCookie), deleteAt: { $gt: new Date(now()) },
    });
    if (!session) return null;
    const user = await users.findOne({ _id: session.userId });
    if (!user) return null;
    req.paymentUser = user._id;
    return profile(user);
  }

  app.get('/api/health', async (req, res) => {
    await db.command({ ping: 1 });
    res.json({ status: 'ok' });
  });

  app.get('/api/auth/me', async (req, res) => res.json({ user: await currentUser(req) }));

  app.get('/api/portal/me', async (req, res) => {
    const user = await currentUser(req);
    if (!user) return failure(res, 401, 'Sign in to continue.');
    res.json({ user });
  });

  app.post('/api/auth/signup', async (req, res) => {
    if (!await rateLimit(res, 'signup-ip', req.ip, 15, 10 * minute)) return;
    if (await currentUser(req)) return failure(res, 409, 'Sign out before switching accounts.');
    const { name: rawName, identifier, password } = req.body ?? {};
    const name = typeof rawName === 'string' ? rawName.trim() : '';
    const email = normalizeEmail(identifier);
    const phone = email ? null : normalizePhone(identifier);
    if (!email && !phone) return failure(res, 400, 'Enter a valid email address or phone number.');
    if (!name || name.length > 100) return failure(res, 400, 'Enter your name (up to 100 characters).');
    if (!passwordAllowed(password)) return failure(res, 400, 'Use a password with 5–128 characters.');
    if (!await rateLimit(res, 'signup-account', email ?? phone, 5, 60 * minute)) return;

    const contact = email ? { email } : { phone };
    const conflict = () => failure(res, 409, 'That email or phone is already in use.');
    if (await users.findOne(contact)) return conflict();
    const user = {
      _id: opaqueToken(), ...contact, name, avatarUrl: '',
      passwordHash: await hashPassword(password), createdAt: new Date(now()),
    };
    try {
      await users.insertOne(user);
    } catch (error) {
      if (error.code !== 11000) throw error;
      return conflict();
    }
    await startSession(req, res, user);
  });

  app.post('/api/auth/login', async (req, res) => {
    const { identifier, password } = req.body ?? {};
    const email = normalizeEmail(identifier);
    const phone = email ? null : normalizePhone(identifier);
    if (!await rateLimit(res, 'password-ip', req.ip, 30, 10 * minute)) return;
    if (email || phone) {
      if (!await rateLimit(res, 'password-account', email ?? phone, 10, 15 * minute)) return;
    }
    const user = email ? await users.findOne({ email }) : phone ? await users.findOne({ phone }) : null;
    if (!await verifyPassword(password, user?.passwordHash)) {
      return failure(res, 401, 'Email, phone, or password is incorrect.');
    }
    await startSession(req, res, user);
  });

  app.post('/api/auth/logout', async (req, res) => {
    await sessions.deleteOne({ _id: cookieId(req, sessionCookie) });
    res.clearCookie(sessionCookie, cookie).sendStatus(204);
  });

  app.use('/api/bookings', async (req, res, next) => {
    if (!await currentUser(req)) return failure(res, 401, 'Sign in to continue.');
    next();
  }, createBookings(db, now));

  app.use('/api/payments', async (req, res, next) => {
    if (!await currentUser(req)) return failure(res, 401, 'Sign in to continue.');
    if (req.method === 'POST' && req.path === '/create-order' &&
      !await rateLimit(res, 'payment-orders', req.paymentUser, 10, 10 * minute)) return;
    next();
  }, payments.router);

  app.use('/api', (req, res) => failure(res, 404, 'Endpoint not found.'));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.status === 400 || error.status === 413) {
      return failure(res, error.status, 'Invalid request body.');
    }
    console.error('IRON HEART API request failed.');
    failure(res, 500, 'The service is temporarily unavailable.');
  });
  return app;
}
