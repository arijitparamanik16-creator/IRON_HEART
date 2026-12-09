import express from 'express';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

const plans = new Map(Object.entries({
  monthly: { name: 'Monthly', amountPaise: 79900, months: 1 },
  quarterly: { name: 'Quarterly', amountPaise: 289900, months: 3 },
  half_yearly: { name: 'Half-yearly', amountPaise: 429900, months: 6 },
  yearly: { name: 'Yearly', amountPaise: 599900, months: 12 },
}));
const istOffset = 330 * 60_000;
const orderIdValid = id => typeof id === 'string' && /^order_[A-Za-z0-9]+$/.test(id);
const paymentIdValid = id => typeof id === 'string' && /^pay_[A-Za-z0-9]+$/.test(id);
const fail = (res, status, message) => res.status(status).json({ message });

export function expiryFor(start, months) {
  const ist = new Date(start.getTime() + istOffset);
  const year = ist.getUTCFullYear();
  const month = ist.getUTCMonth() + months;
  const day = Math.min(ist.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
  return new Date(Date.UTC(year, month, day + 1) - istOffset - 1);
}

export function validSignature(secret, payload, signature) {
  return Boolean(secret && typeof signature === 'string' && /^[a-f\d]{64}$/i.test(signature) &&
    timingSafeEqual(createHmac('sha256', secret).update(payload).digest(), Buffer.from(signature, 'hex')));
}

export function buildGateway(keyId, keySecret) {
  if (!keyId?.startsWith('rzp_test_') || !keySecret) return null;
  const auth = 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  async function request(path, data) {
    const response = await fetch('https://api.razorpay.com/v1/' + path, {
      method: data ? 'POST' : 'GET',
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify(data), signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error('Razorpay request failed');
    return response.json();
  }
  return {
    keyId,
    verify: (orderId, paymentId, signature) => validSignature(keySecret, `${orderId}|${paymentId}`, signature),
    create: ({ amountPaise }) => request('orders', {
      amount: amountPaise, currency: 'INR', receipt: randomUUID(),
    }),
    fetch: id => request('payments/' + id),
    list: async id => (await request('orders/' + id + '/payments')).items,
  };
}

export async function currentMembership(db, userId, time) {
  const orders = await db.collection('payments').find({ userId, status: 'captured' })
    .sort({ capturedAt: -1 }).toArray();
  const valid = orders.filter(order =>
    (order.refunds ?? []).reduce((sum, refund) => sum + refund.amount, 0) < order.amountPaise
  );
  const active = valid.find(row => row.membership.startsAt <= time && row.membership.expiresAt >= time);
  const order = active ?? valid[0];
  if (!order) return null;
  return {
    ...order.membership, planCode: order.planCode, name: order.name,
    amountPaise: order.amountPaise, months: order.months,
    status: active ? 'active' : 'expired',
  };
}

export function createPayments(db, gateway, webhookSecret, now = Date.now) {
  const payments = db.collection('payments');
  const router = express.Router();

  function summary(order) {
    return { orderId: order._id, status: order.status };
  }

  function matches(order, payment) {
    return paymentIdValid(payment?.id) && payment.order_id === order._id &&
      payment.amount === order.amountPaise && payment.currency === order.currency;
  }

  async function capture(order, payment, capturedAt = new Date(now())) {
    if (order.status === 'captured') return order;
    if (!matches(order, payment) || payment.status !== 'captured') return order;
    // Embedding the membership in its payment makes activation one atomic write.
    return await payments.findOneAndUpdate({ _id: order._id, status: { $ne: 'captured' } }, {
      $set: {
        status: 'captured', paymentId: payment.id, capturedAt,
        membership: { startsAt: capturedAt, expiresAt: expiryFor(capturedAt, order.months) },
      },
    }, { returnDocument: 'after' }) ?? await payments.findOne({ _id: order._id });
  }

  function ownedOrder(req, id) {
    return orderIdValid(id) ? payments.findOne({ _id: id, userId: req.paymentUser }) : null;
  }

  router.post('/create-order', async (req, res) => {
    const membership = await currentMembership(db, req.paymentUser, now());
    if (membership?.status === 'active') {
      return fail(res, 409, 'You can purchase another plan after your current membership expires.');
    }
    if (!gateway) return fail(res, 503, 'Razorpay test checkout needs a Test Mode key ID and secret.');
    const plan = plans.get(req.body?.planCode);
    if (!plan) return fail(res, 400, 'Select a valid membership plan.');
    let order;
    try {
      order = await gateway.create(plan);
    } catch {
      return fail(res, 502, 'Razorpay could not create an order. Check your test keys and try again.');
    }
    if (!orderIdValid(order.id) || order.amount !== plan.amountPaise || order.currency !== 'INR') {
      return fail(res, 502, 'Razorpay returned unexpected order details.');
    }
    await payments.insertOne({
      _id: order.id, userId: req.paymentUser, planCode: req.body.planCode, ...plan,
      currency: 'INR', status: 'pending', createdAt: new Date(now()),
    });
    res.status(201).json({ orderId: order.id, keyId: gateway.keyId, amountPaise: plan.amountPaise, currency: 'INR' });
  });

  router.post('/verify', async (req, res) => {
    if (!gateway) return fail(res, 503, 'Razorpay test checkout is unavailable.');
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body ?? {};
    const order = await ownedOrder(req, razorpay_order_id);
    if (!order) return fail(res, 404, 'Order not found.');
    if (!paymentIdValid(razorpay_payment_id) || !gateway.verify(order._id, razorpay_payment_id, razorpay_signature)) {
      return fail(res, 400, 'Payment signature could not be verified.');
    }
    let payment;
    try {
      payment = await gateway.fetch(razorpay_payment_id);
    } catch {
      return fail(res, 502, 'Razorpay confirmation is temporarily unavailable. Check payment status again.');
    }
    if (!matches(order, payment) || payment.id !== razorpay_payment_id) {
      return fail(res, 409, 'Payment details do not match your order.');
    }
    const updated = await capture(order, payment);
    res.status(updated.status === 'captured' ? 200 : 202).json(summary(updated));
  });

  router.post('/cancel', async (req, res) => {
    const order = await ownedOrder(req, req.body?.orderId);
    if (!order) return fail(res, 404, 'Order not found.');
    const updated = await payments.findOneAndUpdate({ _id: order._id, status: 'pending' },
      { $set: { status: 'cancelled' } }, { returnDocument: 'after' });
    res.json(summary(updated ?? await payments.findOne({ _id: order._id })));
  });

  router.get('/orders/:orderId', async (req, res) => {
    const order = await ownedOrder(req, req.params.orderId);
    if (!order) return fail(res, 404, 'Order not found.');
    if (!gateway || order.status === 'captured') return res.json(summary(order));
    let attempts;
    try {
      attempts = await gateway.list(order._id);
    } catch {
      return fail(res, 502, 'Could not check the payment status. Try again shortly.');
    }
    const captured = attempts.find(payment => payment.status === 'captured' && matches(order, payment));
    if (captured) return res.json(summary(await capture(order, captured)));
    if (attempts.some(payment => payment.status === 'authorized' && matches(order, payment))) {
      return res.json({ orderId: order._id, status: 'pending' });
    }
    const failed = attempts.some(payment => payment.status === 'failed' && matches(order, payment));
    if (failed && order.status === 'pending') {
      await payments.updateOne({ _id: order._id, status: 'pending' }, { $set: { status: 'failed' } });
    }
    res.json(summary(await payments.findOne({ _id: order._id })));
  });

  router.get('/history', async (req, res) => {
    const page = Number(req.query.page ?? 1);
    if (!Number.isInteger(page) || page < 1 || page > 10000) {
      return fail(res, 400, 'Choose a valid history page.');
    }
    const pageSize = 10;
    const orders = await payments.find({ userId: req.paymentUser })
      .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize + 1).toArray();
    const transactions = orders.slice(0, pageSize).map(order => {
      const refundedPaise = (order.refunds ?? []).reduce((sum, refund) => sum + refund.amount, 0);
      return {
        orderId: order._id, paymentId: order.paymentId, planName: order.name,
        amountPaise: order.amountPaise, currency: order.currency, refundedPaise,
        status: refundedPaise >= order.amountPaise ? 'refunded'
          : refundedPaise > 0 ? 'partially_refunded' : order.status,
        createdAt: order.createdAt, capturedAt: order.capturedAt,
      };
    });
    res.json({ transactions, hasMore: orders.length > pageSize });
  });

  router.get('/membership', async (req, res) => {
    res.json({ membership: await currentMembership(db, req.paymentUser, now()) });
  });

  const webhook = [
    express.raw({ type: 'application/json', limit: '256kb' }),
    async (req, res) => {
      if (!webhookSecret || !Buffer.isBuffer(req.body) ||
        !validSignature(webhookSecret, req.body, req.get('X-Razorpay-Signature'))) {
        return fail(res, 401, 'Invalid Razorpay webhook signature.');
      }
      let event;
      try { event = JSON.parse(req.body); } catch { return fail(res, 400, 'Invalid webhook body.'); }
      const payment = event.payload?.payment?.entity;
      if (event.event === 'refund.processed') {
        const refund = event.payload?.refund?.entity;
        if (refund?.status === 'processed' && /^rfnd_[A-Za-z0-9]+$/.test(refund.id) &&
          paymentIdValid(refund.payment_id) && Number.isInteger(refund.amount) && refund.amount > 0 &&
          refund.currency === 'INR') {
          const order = await payments.findOne({ paymentId: refund.payment_id, status: 'captured' });
          if (!order) return fail(res, 503, 'Waiting for payment capture.');
          if (refund.amount <= order.amountPaise) {
            await payments.updateOne({ _id: order._id, 'refunds.id': { $ne: refund.id } },
              { $push: { refunds: { id: refund.id, amount: refund.amount, processedAt: new Date(now()) } } });
          }
        }
      }
      if (orderIdValid(payment?.order_id)) {
        const order = await payments.findOne({ _id: payment.order_id });
        if (order && matches(order, payment)) {
          if (event.event === 'payment.captured') {
            await capture(order, payment, new Date(event.created_at * 1000 || now()));
          }
          if (event.event === 'payment.failed' && payment.status === 'failed') {
            await payments.updateOne({ _id: order._id, status: 'pending' }, { $set: { status: 'failed' } });
          }
        }
      }
      res.sendStatus(204);
    },
  ];
  return { router, webhook };
}
