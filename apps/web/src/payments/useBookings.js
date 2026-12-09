import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { apiRequest } from '../context/AuthContext';

const ist = { timeZone: 'Asia/Kolkata' };
const date = new Intl.DateTimeFormat('en-IN', { ...ist, dateStyle: 'medium' });
const time = new Intl.DateTimeFormat('en-IN', { ...ist, hour: 'numeric', minute: '2-digit' });
export const bookingDate = value => date.format(new Date(value));
export const bookingTime = value => time.format(new Date(value));
export const bookingRange = slot => `${bookingTime(slot.startsAt)} – ${bookingTime(slot.endsAt)}`;

export function useBookings() {
  const [bookings, setBookings] = useState(null);
  const [bookingError, setBookingError] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setBookingError('');
    try {
      setBookings((await apiRequest('bookings')).bookings);
    } catch {
      setBookingError('Could not load your bookings.');
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  async function change(path, body, message) {
    if (busy) return;
    setBusy(true);
    try {
      await apiRequest(path, 'POST', body);
      toast.success(message);
    } catch (error) {
      toast.error(error.message);
    } finally {
      await refresh();
      setBusy(false);
    }
  }

  return {
    bookings, bookingError, busy, refresh,
    book: (date, slotId) => change('bookings', { date, slotId }, 'Workout slot booked.'),
    cancel: slotId => change('bookings/cancel', { slotId }, 'Workout booking cancelled.'),
  };
}
