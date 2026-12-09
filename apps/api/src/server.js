import { createApp } from './app.js';
import { connect, prepare } from './db.js';
import { buildGateway } from './payments.js';

const { MONGODB_URI, OTP_PEPPER, EMAIL_PROVIDER_API_KEY, EMAIL_FROM_ADDRESS,
  CLIENT_ORIGIN = 'http://localhost:5173', PORT = 3001, NODE_ENV } = process.env;
const missing = Object.entries({ MONGODB_URI, OTP_PEPPER, EMAIL_PROVIDER_API_KEY, EMAIL_FROM_ADDRESS })
  .filter(([, value]) => !value?.trim()).map(([name]) => name);

class StartupError extends Error {}

function validClientOrigin() {
  try {
    const url = new URL(CLIENT_ORIGIN);
    return url.origin === CLIENT_ORIGIN &&
      (url.protocol === 'https:' || (NODE_ENV !== 'production' && url.protocol === 'http:'));
  } catch {
    return false;
  }
}

function atlasStartupMessage(error) {
  if (error.name === 'MongoParseError') return 'MONGODB_URI has an invalid MongoDB connection string format.';
  if (error.code === 18 || error.code === 8000 && /auth/i.test(error.message)) {
    return 'Atlas rejected authentication. Check the database username and password in MONGODB_URI.';
  }
  if (error.code === 13) return 'Atlas denied an operation. Check the database user permissions on iron_heart.';
  if (error.code === 11000) return 'Atlas could not create a unique index because duplicate account records exist.';
  if (error.name === 'MongoServerSelectionError' || /^(?:ENOTFOUND|ENODATA|EAI_AGAIN|ECONNREFUSED|ETIMEOUT)$/.test(error.code)) {
    return 'Atlas could not be reached. Check cluster status, connection string, and Render outbound IP ranges in Atlas Network Access.';
  }
  return 'Atlas connection or database initialization failed. Check the database URI and permissions.';
}

async function main() {
  if (missing.length) throw new StartupError(`Missing API variables: ${missing.join(', ')}`);
  if (Buffer.byteLength(OTP_PEPPER) < 32) throw new StartupError('OTP_PEPPER must be at least 32 bytes.');
  if (!validClientOrigin()) {
    throw new StartupError('CLIENT_ORIGIN must be the exact frontend origin without a path or trailing slash. Production requires HTTPS.');
  }
  const port = Number(PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new StartupError('PORT must be a valid TCP port.');

  let client;
  let db;
  try {
    ({ client, db } = await connect(MONGODB_URI));
    await prepare(db);
  } catch (error) {
    await client?.close();
    throw new StartupError(atlasStartupMessage(error));
  }

  const app = createApp({
    db, origin: CLIENT_ORIGIN, pepper: OTP_PEPPER, secure: NODE_ENV === 'production',
    gateway: buildGateway(process.env.RAZORPAY_KEY_ID, process.env.RAZORPAY_KEY_SECRET),
    webhookSecret: process.env.RAZORPAY_KEY_ID?.startsWith('rzp_test_') ? process.env.RAZORPAY_WEBHOOK_SECRET : undefined,
    async sendCode(email, code) {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${EMAIL_PROVIDER_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: EMAIL_FROM_ADDRESS, to: [email], subject: 'Verify your IRON HEART email',
          text: `Your IRON HEART code is ${code}. It expires in 10 minutes. If you did not request this, ignore this email.`,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error('Email provider rejected the request');
    },
  });

  const host = NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1';
  const server = app.listen(port, host, error => {
    if (error) {
      console.error('API startup failed: could not bind the configured port.');
      process.exitCode = 1;
      void client.close();
      return;
    }
    console.log(`IRON HEART API listening on port ${port}`);
  });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => server.close(() => client.close()));
  }
}

main().catch(error => {
  console.error(`API startup failed: ${error instanceof StartupError ? error.message : 'Unexpected startup error.'}`);
  process.exitCode = 1;
});
