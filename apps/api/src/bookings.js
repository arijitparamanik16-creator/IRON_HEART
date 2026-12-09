import express from 'express';
import { currentMembership } from './payments.js';

const minute = 60_000;
const offset = 330 * minute;
const dayMs = 24 * 60 * minute;
const capacity = 10;
const defaultSettings = { openingTime: '06:00', closingTime: '22:00',
  slotDurationMinutes: 60, cancellationCutoffMinutes: 120, closureDates: [] };
const fail = (res, status, message) => res.status(status).json({ message });
const istDate = time => new Date(time + offset).toISOString().slice(0, 10);
const clockMinutes = value => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));

export async function prepareBooking(db) {
  await Promise.all([
    db.collection('gym_settings').updateOne({ _id: 'default' }, { $setOnInsert: defaultSettings }, { upsert: true }),
    db.collection('slot_buckets').createIndex({ date: 1, startsAt: 1 }),
    db.collection('slot_buckets').createIndex({ members: 1, startsAt: 1 }),
  ]);
}

function schedule(date, settings) {
  if (settings.closureDates.includes(date)) return [];
  const midnight = Date.parse(date + 'T00:00:00+05:30');
  const opening = clockMinutes(settings.openingTime);
  const closing = clockMinutes(settings.closingTime);
  const duration = settings.slotDurationMinutes;
  const slots = [];
  if (!Number.isInteger(duration) || duration < 1) return slots;
  for (let start = opening; start + duration <= closing; start += duration) {
    const startsAt = new Date(midnight + start * minute);
    slots.push({ _id: startsAt.toISOString(), date, startsAt,
      endsAt: new Date(midnight + (start + duration) * minute),
      cancelBy: new Date(midnight + (start - settings.cancellationCutoffMinutes) * minute) });
  }
  return slots;
}

export function createBookings(db, now) {
  const router = express.Router();
  const buckets = db.collection('slot_buckets');
  const settings = async () => await db.collection('gym_settings').findOne({ _id: 'default' }) ?? defaultSettings;
  const dates = () => Array.from({ length: 14 }, (_, i) => istDate(now() + i * dayMs));
  const booking = row => ({ id: row._id, startsAt: row.startsAt, endsAt: row.endsAt,
    cancelBy: row.cancelBy, canCancel: row.cancelBy > now() });

  router.get('/slots', async (req, res) => {
    const availableDates = dates();
    const date = req.query.date ?? availableDates[0];
    if (!availableDates.includes(date)) return fail(res, 400, 'Choose a date in the next 14 days.');
    const config = await settings();
    const rows = await buckets.find({ date }).toArray();
    const byId = new Map(rows.map(row => [row._id, row]));
    const membership = await currentMembership(db, req.paymentUser, now());
    res.json({
      date, availableDates, closed: config.closureDates.includes(date),
      canBook: membership?.status === 'active',
      slots: schedule(date, config).filter(slot => slot.startsAt > now()).map(slot => {
        const members = byId.get(slot._id)?.members ?? [];
        return { ...booking(slot), capacity, bookedCount: members.length, booked: members.includes(req.paymentUser),
          covered: membership?.status === 'active' && slot.endsAt <= new Date(membership.expiresAt.getTime() + 1) };
      }),
    });
  });

  router.get('/', async (req, res) => {
    const rows = await buckets.find({ members: req.paymentUser, startsAt: { $gt: new Date(now()) } })
      .sort({ startsAt: 1 }).toArray();
    res.json({ bookings: rows.map(booking) });
  });

  router.post('/', async (req, res) => {
    const { date, slotId } = req.body ?? {};
    if (!dates().includes(date) || typeof slotId !== 'string') return fail(res, 400, 'Choose a valid workout slot.');
    const slot = schedule(date, await settings()).find(item => item._id === slotId);
    if (!slot || slot.startsAt <= now()) return fail(res, 409, 'This slot is no longer available.');
    const membership = await currentMembership(db, req.paymentUser, now());
    if (membership?.status !== 'active' || slot.endsAt.getTime() > membership.expiresAt.getTime() + 1) {
      return fail(res, 403, 'Your membership must cover the workout slot.');
    }
    const { _id, ...times } = slot;
    await buckets.updateOne({ _id }, { $setOnInsert: { ...times, members: [] } }, { upsert: true });
    const result = await buckets.updateOne({
      _id: slot._id, startsAt: { $gt: new Date(now()) },
      members: { $ne: req.paymentUser }, ['members.' + (capacity - 1)]: { $exists: false },
    }, { $push: { members: req.paymentUser } });
    if (!result.modifiedCount) {
      const existing = await buckets.findOne({ _id: slot._id });
      if (existing?.members.includes(req.paymentUser)) return fail(res, 409, 'You already booked this slot.');
      return fail(res, 409, slot.startsAt <= now() ? 'This slot has already started.' : 'This slot is full.');
    }
    res.status(201).json({ booking: booking(slot) });
  });

  router.post('/cancel', async (req, res) => {
    const slotId = req.body?.slotId;
    if (typeof slotId !== 'string') return fail(res, 400, 'Choose a booking to cancel.');
    const result = await buckets.updateOne({
      _id: slotId, members: req.paymentUser, cancelBy: { $gt: new Date(now()) },
    }, { $pull: { members: req.paymentUser } });
    if (!result.modifiedCount) return fail(res, 409, 'This booking was already removed or the cancellation deadline passed.');
    res.sendStatus(204);
  });
  return router;
}
