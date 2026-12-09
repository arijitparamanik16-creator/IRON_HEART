import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../src/app.js';
import { createHash, createHmac } from 'node:crypto';
import { buildGateway, expiryFor, validSignature } from '../src/payments.js';

const origin = 'http://localhost:5173';
const testPassword = 'correct horse battery staple';

// Synchronous map mutations model atomic MongoDB writes for HTTP contract tests.
function fakeDatabase() {
  const collections = new Map();
  return {
    async command() { return { ok: 1 }; },
    collection(name) {
      if (collections.has(name)) return collections.get(name);
      const rows = new Map();
      function matches(row, filter) {
        return Object.entries(filter).every(([key, expected]) => {
          const value = key.split('.').reduce((parent, part) => parent?.[part], row);
          const equal = candidate => Array.isArray(value) ? value.includes(candidate) : value === candidate;
          if (expected?.$gt !== undefined) return value > expected.$gt;
          if (expected?.$lt !== undefined) return value < expected.$lt;
          if (expected?.$ne !== undefined) return !equal(expected.$ne);
          if (expected?.$exists !== undefined) return (value !== undefined) === expected.$exists;
          return equal(expected);
        });
      }
      function find(filter) {
        const row = rows.get(filter._id);
        return row && matches(row, filter) ? row : null;
      }
      function update(filter, changes, options = {}) {
        let row = find(filter);
        if (!row && options.upsert) row = { _id: filter._id, ...changes.$setOnInsert };
        if (!row) return null;
        row = { ...row, ...changes.$set };
        for (const [key, amount] of Object.entries(changes.$inc ?? {})) {
          row[key] = (row[key] ?? 0) + amount;
        }
        for (const key of Object.keys(changes.$unset ?? {})) delete row[key];
        for (const [key, item] of Object.entries(changes.$push ?? {})) row[key] = [...(row[key] ?? []), item];
        for (const [key, item] of Object.entries(changes.$pull ?? {})) row[key] = row[key].filter(value => value !== item);
        rows.set(row._id, row);
        return row;
      }
      const collection = {
        findOne: async filter => [...rows.values()].find(row => matches(row, filter)) ?? null,
        findOneAndUpdate: async (...args) => update(...args),
        async updateOne(...args) { const count = update(...args) ? 1 : 0; return { modifiedCount: count, matchedCount: count }; },
        find(filter) {
          const results = [...rows.values()].filter(row => matches(row, filter));
          let offset = 0;
          let maximum = results.length;
          const cursor = {
            sort(sort) {
              results.sort((first, second) => {
                for (const [key, order] of Object.entries(sort)) {
                  if (first[key] > second[key]) return order;
                  if (first[key] < second[key]) return -order;
                }
                return 0;
              });
              return cursor;
            },
            skip(count) { offset = count; return cursor; },
            limit(count) { maximum = count; return cursor; },
            async toArray() { return results.slice(offset, offset + maximum); },
          };
          return cursor;
        },
        async insertOne(row) { rows.set(row._id, row); },
        async deleteOne(filter) { if (find(filter)) rows.delete(filter._id); },
      };
      collections.set(name, collection);
      return collection;
    },
  };
}

async function fixture(t, payments = {}) {
  const db = fakeDatabase();
  await db.collection('users').insertOne({ _id: 'google-subject', email: 'tester@gmail.com', name: 'Existing member' });
  const delivered = [];
  let time = Date.now();
  let sequence = 100000;
  const server = createApp({
    ...payments,
    db, origin, pepper: 'test-only-pepper', now: () => time,
    generateCode: () => String(++sequence),
    async sendCode(email, code) { delivered.push({ email, code }); },
  }).listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, 'listening');

  let cookies = new Map();
  async function request(path, { method = 'GET', body, cookie, headers: extras } = {}) {
    const headers = {
      Cookie: cookie ?? [...cookies.values()].join('; '),
      ...(method === 'POST' && { Origin: origin, 'X-IRON-HEART-CSRF': '1', 'Content-Type': 'application/json' }),
      ...extras,
    };
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/${path}`, {
      method, headers, body: JSON.stringify(body),
    });
    const setCookies = response.headers.getSetCookie();
    for (const header of setCookies) {
      const pair = header.split(';')[0];
      const [key, value] = pair.split('=');
      if (value) cookies.set(key, pair);
      else cookies.delete(key);
    }
    return { status: response.status, body: response.status === 204 ? null : await response.json(), setCookies };
  }
  const post = (path, body, options) => request(`auth/${path}`, { method: 'POST', body, ...options });
  return {
    db, delivered, request, post, start: (email = 'tester@gmail.com') => post('signup/start', { email }),
    complete: (password = testPassword) => post('signup/complete', { name: 'Test Member', phone: '+919876543210', password }),
    login: (identifier = 'tester@gmail.com', password = testPassword) => post('login', { identifier, password }),
    advance: minutes => { time += minutes * 60_000; },
    cookie: name => cookies.get(name),
    verify: (code = delivered.at(-1)?.code, options) => post('otp/verify', { code }, options),
  };
}

test('signup requires email proof and password setup before issuing a session', async t => {
  const f = await fixture(t);
  assert.equal((await f.request('health')).status, 200);
  assert.equal((await f.start('invalid')).status, 400);
  assert.equal((await f.complete()).status, 401);
  const result = await f.start('new@example.com');
  assert.equal(result.status, 200);
  assert.equal(result.body.email, 'new@example.com');
  assert.match(result.setCookies[0], /HttpOnly.*SameSite=Lax/);
  assert.equal(f.delivered[0].email, 'new@example.com');
  assert.equal((await f.verify(f.delivered[0].code, { cookie: '' })).status, 401);
  assert.equal((await f.verify()).body.verified, true);
  assert.equal(f.cookie('ih_session'), undefined);
  assert.equal((await f.request('portal/me')).status, 401);
  const password = 't4#pQ';
  assert.equal((await f.complete('abcd')).status, 400);
  const created = await f.complete(password);
  assert.equal(created.status, 200);
  assert.equal(created.body.user.phone, '+919876543210');
  assert.equal(created.body.user.passwordHash, undefined);
  const account = await f.db.collection('users').findOne({ email: 'new@example.com' });
  assert.ok(account.passwordHash && account.passwordHash !== password);
  assert.equal((await f.post('logout')).status, 204);
  assert.equal((await f.login('9876543210', 'wrong')).status, 401);
  assert.equal((await f.login('9876543210', password)).status, 200);
  assert.equal((await f.post('logout')).status, 204);
  assert.equal((await f.login('NEW@example.com', password)).status, 200);
});

test('expired, superseded, and concurrently replayed codes fail', async t => {
  const f = await fixture(t);
  await f.start();
  const oldCode = f.delivered[0].code;
  const preAuth = f.cookie('ih_pre_auth');
  assert.equal((await f.post('otp/resend')).status, 429);
  f.advance(10);
  assert.equal((await f.verify(oldCode)).status, 410);
  assert.equal((await f.post('otp/resend')).status, 200);
  assert.equal((await f.verify(oldCode)).status, 422);
  const code = f.delivered.at(-1).code;
  const attempts = await Promise.all([f.verify(code, { cookie: preAuth }), f.verify(code, { cookie: preAuth })]);
  assert.equal(attempts.filter(response => response.status === 200).length, 1);
  assert.equal((await f.verify(code, { cookie: preAuth })).status, 401);
});

test('five failures lock a challenge, including resend', async t => {
  const f = await fixture(t);
  await f.start();
  for (let remaining = 4; remaining >= 0; remaining--) {
    const result = await f.verify('000000');
    assert.equal(result.status, 422);
    assert.equal(result.body.attemptsRemaining, remaining);
  }
  f.advance(1);
  assert.equal((await f.verify()).status, 429);
  assert.equal((await f.post('otp/resend')).status, 429);
});

test('retired admin endpoint stays unavailable and logout revokes the old cookie', async t => {
  const f = await fixture(t);
  assert.equal((await f.post('signup/start', { email: 'tester@gmail.com' }, { headers: { Origin: 'https://elsewhere.test' } })).status, 403);
  await f.start();
  assert.equal((await f.verify()).status, 200);
  assert.equal((await f.complete()).status, 200);
  const cookie = f.cookie('ih_session');
  assert.equal((await f.request('auth/me')).body.user.email, 'tester@gmail.com');
  assert.equal((await f.request('portal/me')).status, 200);
  assert.equal((await f.request('admin/access')).status, 404);
  await f.db.collection('users').updateOne({ _id: 'google-subject' }, { $set: { role: 'admin' } });
  assert.equal((await f.request('admin/access')).status, 404);
  assert.equal((await f.request('auth/me')).body.user.role, undefined);
  assert.equal((await f.post('logout', undefined, { headers: { 'X-IRON-HEART-CSRF': '0' } })).status, 403);
  assert.equal((await f.post('logout')).status, 204);
  assert.equal((await f.request('auth/me', { cookie })).body.user, null);
  assert.equal((await f.request('portal/me', { cookie })).status, 401);
  assert.equal((await f.request('admin/access', { cookie })).status, 404);
});

test('send rate limit applies across new challenges for the same email', async t => {
  const f = await fixture(t);
  for (let count = 0; count < 5; count++) assert.equal((await f.start()).status, 200);
  assert.equal((await f.start()).status, 429);
  assert.equal(f.delivered.length, 5);
});

test('Razorpay uses server prices, verifies capture, and activates an order only once', async t => {
  const secret = 'test-secret';
  const orderId = 'order_test123';
  const paymentId = 'pay_test123';
  const signature = createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  let status = 'authorized';
  let orderCount = 0;
  const f = await fixture(t, {
    gateway: {
      keyId: 'rzp_test_example',
      async create(plan) {
        return { id: orderCount++ ? 'order_renewal' : orderId, amount: plan.amountPaise, currency: 'INR' };
      },
      async fetch() { return { id: paymentId, order_id: orderId, amount: 79900, currency: 'INR', status }; },
      verify: (order, payment, signed) => validSignature(secret, `${order}|${payment}`, signed),
    },
    webhookSecret: secret,
  });
  const post = (path, body, options) => f.request(path, { method: 'POST', body, ...options });
  assert.equal((await post('payments/create-order', { planCode: 'monthly' })).status, 401);
  await f.start();
  await f.verify();
  await f.complete();
  const order = await post('payments/create-order', { planCode: 'monthly', amount: 1 });
  assert.equal(order.status, 201);
  assert.equal(order.body.amountPaise, 79900);
  const data = { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature };
  assert.equal((await post('payments/verify', { ...data, razorpay_signature: 'forged' })).status, 400);
  assert.equal((await post('payments/verify', data, { cookie: '' })).status, 401);
  assert.equal((await post('payments/verify', data)).status, 202);
  assert.equal((await post('payments/cancel', { orderId })).body.status, 'cancelled');

  const event = {
    event: 'payment.captured',
    payload: { payment: { entity: { id: paymentId, order_id: orderId, amount: 79900, currency: 'INR', status: 'captured' } } },
  };
  const eventSignature = createHmac('sha256', secret).update(JSON.stringify(event)).digest('hex');
  assert.equal((await post('webhooks/razorpay', event)).status, 401);
  const headers = { 'X-Razorpay-Signature': eventSignature };
  assert.equal((await post('webhooks/razorpay', event, { headers })).status, 204);
  const payments = f.db.collection('payments');
  const captured = await payments.findOne({ _id: orderId });
  assert.equal(captured.status, 'captured');
  assert.ok(captured.membership.expiresAt > captured.membership.startsAt);
  f.advance(10);
  status = 'captured';
  assert.equal((await post('payments/verify', data)).status, 200);
  assert.equal((await post('webhooks/razorpay', event, { headers })).status, 204);
  assert.deepEqual(await payments.findOne({ _id: orderId }), captured);
  assert.equal((await post('payments/cancel', { orderId })).body.status, 'captured');
  assert.equal((await post('payments/create-order', { planCode: 'yearly' })).status, 409);
  f.advance(32 * 24 * 60);
  assert.equal((await f.login()).status, 200);
  assert.equal((await post('payments/create-order', { planCode: 'monthly' })).status, 201);
});

test('Razorpay live keys are disabled and IST month-end expiry is clamped', () => {
  assert.equal(buildGateway('rzp_live_example', 'secret'), null);
  assert.equal(expiryFor(new Date('2026-01-31T12:00:00Z'), 1).toISOString(), '2026-02-28T18:29:59.999Z');
});

test('transaction history requires a session and paginates only the member’s own orders', async t => {
  const f = await fixture(t);
  assert.equal((await f.request('payments/history')).status, 401);
  await f.start();
  await f.verify();
  await f.complete();
  const orders = f.db.collection('payments');
  const sample = { name: 'Monthly', amountPaise: 79900, currency: 'INR', status: 'captured' };
  for (let index = 0; index < 11; index++) {
    await orders.insertOne({ ...sample, _id: 'order_' + index, userId: 'google-subject',
      createdAt: new Date(index * 1000), refunds: index === 10 ? [{ amount: 1000 }] : [] });
  }
  await orders.insertOne({ ...sample, _id: 'order_private', userId: 'another-member', createdAt: new Date() });

  assert.equal((await f.request('payments/history?page=-1')).status, 400);
  const first = (await f.request('payments/history')).body;
  assert.equal(first.transactions.length, 10);
  assert.equal(first.hasMore, true);
  assert.equal(first.transactions[0].orderId, 'order_10');
  assert.equal(first.transactions[0].status, 'partially_refunded');
  assert.equal(first.transactions[0].userId, undefined);
  const second = (await f.request('payments/history?page=2')).body;
  assert.deepEqual(second.transactions.map(order => order.orderId), ['order_0']);
  assert.equal(second.hasMore, false);
});

test('workout slots enforce membership, unique reservations, capacity, and cancellation cutoff', async t => {
  const f = await fixture(t);
  const users = f.db.collection('users');
  const sessions = f.db.collection('sessions');
  const payments = f.db.collection('payments');
  const startsAt = new Date(Date.now() - 60_000);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60_000);
  const cookies = [];
  for (let index = 0; index < 12; index++) {
    const userId = 'member-' + index;
    const token = String(index).padStart(43, '0');
    await users.insertOne({ _id: userId });
    await sessions.insertOne({
      _id: createHash('sha256').update(token).digest('hex'), userId, deleteAt: expiresAt,
    });
    if (index < 11) await payments.insertOne({
      _id: userId, userId, amountPaise: 79900, capturedAt: startsAt, status: 'captured',
      membership: { startsAt, expiresAt },
    });
    cookies.push('ih_session=' + token);
  }
  const calendar = await f.request('bookings/slots', { cookie: cookies[0] });
  const date = calendar.body.availableDates[1];
  const result = await f.request('bookings/slots?date=' + date, { cookie: cookies[0] });
  const slot = result.body.slots.at(-1);
  assert.equal(slot.bookedCount, 0);
  assert.equal(slot.capacity, 10);
  const reserve = cookie => f.request('bookings', { method: 'POST', cookie, body: { date, slotId: slot.id } });
  assert.equal((await reserve(cookies[11])).status, 403);
  const outcomes = await Promise.all(cookies.slice(0, 11).map(reserve));
  assert.equal(outcomes.filter(row => row.status === 201).length, 10);
  assert.equal(outcomes.filter(row => row.status === 409).length, 1);
  const winner = cookies[outcomes.findIndex(row => row.status === 201)];
  const waiting = cookies[outcomes.findIndex(row => row.status === 409)];
  assert.equal((await reserve(winner)).status, 409);
  assert.equal((await f.request('bookings', { cookie: winner })).body.bookings.length, 1);
  const cancel = cookie => f.request('bookings/cancel', { method: 'POST', cookie, body: { slotId: slot.id } });
  assert.equal((await cancel(waiting)).status, 409);
  assert.equal((await cancel(winner)).status, 204);
  assert.equal((await reserve(waiting)).status, 201);
  f.advance(1 + Math.ceil((Date.parse(slot.cancelBy) - Date.now()) / 60_000));
  assert.equal((await cancel(waiting)).status, 409);
});
