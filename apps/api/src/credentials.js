import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const cost = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const dummy = Buffer.alloc(64);

export function normalizeEmail(value) {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^@\s<>]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email) ? email : null;
}

export function normalizePhone(value) {
  if (typeof value !== 'string' || !/^\+?[0-9 ().-]{8,32}$/.test(value.trim())) return null;
  const phone = value.trim().replace(/[ ().-]/g, '');
  if (/^[6-9]\d{9}$/.test(phone)) return '+91' + phone;
  return /^\+[1-9]\d{7,14}$/.test(phone) ? phone : null;
}

export const passwordAllowed = value => typeof value === 'string' && value.length >= 5 && value.length <= 128;

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await derive(password, salt, 64, cost);
  return salt.toString('hex') + ':' + hash.toString('hex');
}

export async function verifyPassword(password, stored) {
  if (typeof password !== 'string' || !password.length || password.length > 128) return false;
  const valid = typeof stored === 'string' && /^[a-f\d]{32}:[a-f\d]{128}$/.test(stored);
  const [salt, hash] = valid ? stored.split(':') : ['00'.repeat(16), ''];
  const actual = await derive(password, Buffer.from(salt, 'hex'), 64, cost);
  return timingSafeEqual(actual, valid ? Buffer.from(hash, 'hex') : dummy) && valid;
}
