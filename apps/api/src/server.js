import { createApp } from './app.js';
import { connect, prepare } from './db.js';
import { buildGateway } from './payments.js';

const { MONGODB_URI, OTP_PEPPER, EMAIL_PROVIDER_API_KEY, EMAIL_FROM_ADDRESS,
  CLIENT_ORIGIN = 'http://localhost:5173', PORT = 3001, NODE_ENV } = process.env;
const missing = Object.entries({ MONGODB_URI, OTP_PEPPER, EMAIL_PROVIDER_API_KEY, EMAIL_FROM_ADDRESS })
  .filter(([, value]) => !value?.trim()).map(([name]) => name);

async function main() {
  if (missing.length) throw new Error('missing configuration');
  if (Buffer.byteLength(OTP_PEPPER) < 32) throw new Error('invalid OTP pepper length');
  if (new URL(CLIENT_ORIGIN).origin !== CLIENT_ORIGIN ||
    (NODE_ENV === 'production' && !CLIENT_ORIGIN.startsWith('https://'))) throw new Error('invalid origin');

  const { client, db } = await connect(MONGODB_URI);
  try {
    await prepare(db);
  } catch (error) {
    await client.close();
    throw error;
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
  const server = app.listen(Number(PORT), host, () => console.log(`IRON HEART API listening on port ${PORT}`));
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => server.close(() => client.close()));
  }
}

main().catch(() => {
  console.error(missing.length
    ? `Missing API variables: ${missing.join(', ')}`
    : 'API startup failed. Check OTP_PEPPER length, CLIENT_ORIGIN, and Atlas connectivity.');
  process.exitCode = 1;
});
