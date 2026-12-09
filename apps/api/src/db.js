import { MongoClient } from 'mongodb';
import { prepareBooking } from './bookings.js';

export async function connect(uri) {
  if (!uri) throw new Error('MONGODB_URI is required');
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
  try {
    await client.connect();
    return { client, db: client.db('iron_heart') };
  } catch (error) {
    await client.close();
    throw error;
  }
}

export async function prepare(db) {
  const users = db.collection('users');
  await Promise.all([
    prepareBooking(db),
    ...['sessions', 'auth_limits'].map(name =>
      db.collection(name).createIndex({ deleteAt: 1 }, { expireAfterSeconds: 0 })
    ),
    users.createIndex({ email: 1 }, {
      unique: true, name: 'unique_member_email_present', partialFilterExpression: { email: { $type: 'string' } },
    }),
    users.createIndex({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: 'string' } } }),
    db.collection('payments').createIndex({ userId: 1, status: 1, capturedAt: -1 }),
    db.collection('payments').createIndex({ userId: 1, createdAt: -1, _id: -1 }),
    db.collection('payments').createIndex({ paymentId: 1 }, { unique: true, sparse: true }),
  ]);
  // The previous index allowed only one account without an email.
  try {
    await users.dropIndex('unique_member_email');
  } catch (error) {
    if (error.code !== 27) throw error;
  }
}
