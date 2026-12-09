import express from 'express';
import cookieParser from 'cookie-parser';
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { createPayments } from './payments.js';
import { createBookings } from './bookings.js';
import { normalizeEmail, normalizePhone, passwordAllowed, hashPassword, verifyPassword } from './credentials.js';

const minute = 60_000;
const otpLifetime = 10 * minute;
const attemptLifetime = 30 * minute;
const sessionLifetime = 7 * 24 * 60 * minute;
const maxAttempts = 5;
const preAuthCookie = 'ih_pre_auth';
const sessionCookie = 'ih_session';

const opaqueToken = () => randomBytes(32).toString('base64url');
const digest = value => createHash('sha256').update(value).digest('hex');
const failure = (res, status, message) => res.status(status).json({ message });

export function createApp({ db, origin, pepper, secure = false, sendCode,
  gateway, webhookSecret,
  now = Date.now, generateCode = () => String(randomInt(1_000_000)).padStart(6, '0') }) {
  const app = express();
  app.disable('x-powered-by');
  const users = db.collection('users');
  const challenges = db.collection('otp_challenges');
  const sessions = db.collection('sessions');
  const limits = db.collection('auth_limits');
  const payments = createPayments(db, gateway, webhookSecret, now);
  const cookie = { httpOnly: true, secure, sameSite: 'lax', path: '/' };
  const codeHash = (id, code) => createHmac('sha256', pepper).update(`${id}:${code}`).digest('hex');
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

  const details = challenge => ({
    email: challenge.email, expiresAt: challenge.expiresAt, resendAt: challenge.resendAt,
    attemptsRemaining: maxAttempts - challenge.attempts,
  });

  function issueCode(id, previousHash) {
    let code;
    let hash;
    do {
      code = generateCode();
      hash = codeHash(id, code);
    } while (hash === previousHash);
    const time = now();
    return { code, fields: { hash, expiresAt: new Date(time + otpLifetime),
      resendAt: new Date(time + minute), version: opaqueToken() } };
  }

  async function pending(req) {
    return challenges.findOne({
      _id: cookieId(req, preAuthCookie), usedAt: null, deleteAt: { $gt: new Date(now()) },
    });
  }

  function profile({ email, name, avatarUrl, phone }) {
    return { email, name, avatarUrl, phone: phone ?? null };
  }

  async function startSession(req, res, user) {
    await Promise.all([
      sessions.deleteOne({ _id: cookieId(req, sessionCookie) }),
      challenges.deleteOne({ _id: cookieId(req, preAuthCookie) }),
    ]);
    const token = opaqueToken();
    await sessions.insertOne({ _id: digest(token), userId: user._id, deleteAt: new Date(now() + sessionLifetime) });
    res.clearCookie(preAuthCookie, cookie);
    res.cookie(sessionCookie, token, { ...cookie, maxAge: sessionLifetime }).json({ user: profile(user) });
  }

  async function verifiedSignup(req) {
    const challenge = await challenges.findOne({ _id: cookieId(req, preAuthCookie),
      verifiedUntil: { $gt: new Date(now()) } });
    return challenge;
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

  app.get('/api/auth/otp', async (req, res) => {
    const verified = await verifiedSignup(req);
    if (verified) return res.json({ email: verified.email, verified: true });
    const challenge = await pending(req);
    if (!challenge) return failure(res, 401, 'Start signup to request a code.');
    res.json(details(challenge));
  });

  app.post('/api/auth/signup/start', async (req, res) => {
    if (!await rateLimit(res, 'signup-ip', req.ip, 20, 10 * minute)) return;
    if (await currentUser(req)) return failure(res, 409, 'Sign out before switching accounts.');
    const email = normalizeEmail(req.body?.email);
    if (!email) return failure(res, 400, 'Enter a valid email address.');
    if (!await rateLimit(res, 'send-account', email, 5, 60 * minute)) return;

    const token = opaqueToken();
    const _id = digest(token);
    const { code, fields } = issueCode(_id);
    const challenge = {
      _id, ...fields, attempts: 0, usedAt: null, email,
      deleteAt: new Date(now() + attemptLifetime),
    };
    await challenges.deleteOne({ _id: cookieId(req, preAuthCookie) });
    await challenges.insertOne(challenge);
    try {
      await sendCode(challenge.email, code);
    } catch {
      await challenges.deleteOne({ _id });
      return failure(res, 502, 'Email delivery could not be confirmed. Please try again.');
    }
    res.cookie(preAuthCookie, token, { ...cookie, maxAge: attemptLifetime }).json(details(challenge));
  });

  app.post('/api/auth/otp/resend', async (req, res) => {
    if (!await rateLimit(res, 'resend-ip', req.ip, 20, 10 * minute)) return;
    const challenge = await pending(req);
    if (!challenge) return failure(res, 401, 'This signup attempt ended. Start signup again.');
    if (challenge.attempts >= maxAttempts) return failure(res, 429, 'Too many incorrect codes. Start signup again.');
    if (challenge.deleteAt < now() + otpLifetime) {
      return failure(res, 401, 'Start signup again to request another code.');
    }
    if (challenge.resendAt > now()) return failure(res, 429, 'Wait for the resend countdown.');
    if (!await rateLimit(res, 'send-account', challenge.email.toLowerCase(), 5, 60 * minute)) return;

    const { code, fields } = issueCode(challenge._id, challenge.hash);
    const updated = await challenges.findOneAndUpdate({
      _id: challenge._id, version: challenge.version, usedAt: null,
      attempts: { $lt: maxAttempts }, deleteAt: { $gt: new Date(now()) },
    }, { $set: fields }, { returnDocument: 'after' });
    if (!updated) return failure(res, 409, 'This challenge changed. Refresh and try again.');
    try {
      await sendCode(challenge.email, code);
    } catch {
      return res.status(502).json({ ...details(updated),
        message: 'Email delivery could not be confirmed. Wait for the countdown and try again.' });
    }
    res.json(details(updated));
  });

  app.post('/api/auth/otp/verify', async (req, res) => {
    if (!await rateLimit(res, 'verify-ip', req.ip, 30, 10 * minute)) return;
    const code = req.body?.code;
    if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return failure(res, 400, 'Enter all six digits.');
    const challenge = await pending(req);
    if (!challenge) return failure(res, 401, 'This signup attempt ended. Start signup again.');
    if (!await rateLimit(res, 'verify-account', challenge.email, 25, 60 * minute)) return;
    if (challenge.attempts >= maxAttempts) return failure(res, 429, 'Too many incorrect codes. Start signup again.');
    if (challenge.expiresAt <= now()) return failure(res, 410, 'This code expired. Request a new one.');

    const matches = timingSafeEqual(Buffer.from(challenge.hash, 'hex'),
      Buffer.from(codeHash(challenge._id, code), 'hex'));
    const time = new Date(now());
    const changed = await challenges.findOneAndUpdate({
      _id: challenge._id, version: challenge.version, usedAt: null, expiresAt: { $gt: time },
      deleteAt: { $gt: time }, attempts: { $lt: maxAttempts },
    }, matches ? { $set: { usedAt: time, verifiedUntil: new Date(now() + otpLifetime),
      deleteAt: new Date(now() + otpLifetime) }, $unset: { hash: '' } } : { $inc: { attempts: 1 } },
    { returnDocument: 'after' });
    if (!changed) return failure(res, 409, 'This code is no longer valid. Check the latest code or sign in again.');
    if (!matches) return res.status(422).json({ ...details(changed), message: 'That code is incorrect.' });

    res.cookie(preAuthCookie, req.cookies[preAuthCookie], { ...cookie, maxAge: otpLifetime })
      .json({ email: changed.email, verified: true });
  });

  app.post('/api/auth/signup/complete', async (req, res) => {
    if (!await rateLimit(res, 'setup-ip', req.ip, 15, 10 * minute)) return;
    if (await currentUser(req)) return failure(res, 409, 'Sign out before switching accounts.');
    const challenge = await verifiedSignup(req);
    if (!challenge) return failure(res, 401, 'Verify your email before creating a password.');
    const { name: rawName, phone: rawPhone, password } = req.body ?? {};
    const name = typeof rawName === 'string' ? rawName.trim() : '';
    const phone = rawPhone ? normalizePhone(rawPhone) : null;
    if (!name || name.length > 100) return failure(res, 400, 'Enter your name (up to 100 characters).');
    if (rawPhone && !phone) return failure(res, 400, 'Enter a valid phone number with country code.');
    if (!passwordAllowed(password)) return failure(res, 400, 'Use a password with 5–128 characters.');
    const existing = await users.findOne({ email: challenge.email });
    if (existing?.passwordHash) return failure(res, 409, 'This email already has a password. Sign in instead.');
    const passwordHash = await hashPassword(password);
    if (challenge.verifiedUntil <= now()) return failure(res, 401, 'Email verification expired. Start signup again.');
    const user = { _id: existing?._id ?? opaqueToken(), email: challenge.email, name,
      ...(phone && { phone }), avatarUrl: existing?.avatarUrl ?? '', passwordHash, emailVerifiedAt: new Date(now()) };
    try {
      if (existing) {
        const result = await users.updateOne({ _id: existing._id, passwordHash: { $exists: false } },
          { $set: { name, ...(phone && { phone }), passwordHash, emailVerifiedAt: user.emailVerifiedAt } });
        if (!result.matchedCount) return failure(res, 409, 'This email already has a password. Sign in instead.');
      } else {
        await users.insertOne({ ...user, createdAt: new Date(now()) });
      }
    } catch (error) {
      if (error.code !== 11000) throw error;
      return failure(res, 409, 'That email or phone is already in use. Sign in or use another phone.');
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
    await Promise.all([
      sessions.deleteOne({ _id: cookieId(req, sessionCookie) }),
      challenges.deleteOne({ _id: cookieId(req, preAuthCookie) }),
    ]);
    res.clearCookie(sessionCookie, cookie).clearCookie(preAuthCookie, cookie).sendStatus(204);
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
