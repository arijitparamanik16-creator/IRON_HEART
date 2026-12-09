import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PortalShell } from '../components/BrandShell';
import { apiRequest } from '../context/AuthContext';
import { bookingDate, bookingRange, bookingTime, useBookings } from '../payments/useBookings';

export default function BookSlotPage() {
  const { bookings, bookingError, busy, refresh, book, cancel } = useBookings();
  const [date, setDate] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    const path = date ? `bookings/slots?date=${encodeURIComponent(date)}` : 'bookings/slots';
    apiRequest(path).then(result => {
      if (active) {
        setData(result);
        setError('');
      }
    }).catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [date, version]);

  async function change(action) {
    await action();
    setVersion(value => value + 1);
  }
  const ready = data && (!date || data.date === date);

  return (
    <PortalShell>
      <div className="flex flex-col gap-gutter-lg">
        {bookingError && (
          <p role="alert">{bookingError} <button type="button" onClick={refresh} className="underline">Try again</button></p>
        )}
        {bookings?.map(slot => (
          <section key={slot.id} aria-label="Confirmed workout booking"
            className="bg-success-container border border-success text-on-success-container rounded-md p-gutter-md flex flex-col gap-gutter-sm">
            <p className="font-label">Booking confirmed</p>
            <h2 className="font-headline text-headline-lg-mobile uppercase">
              {bookingDate(slot.startsAt)} • {bookingRange(slot)}
            </h2>
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <p className="text-body-sm">
                {slot.canCancel ? `Cancel before ${bookingTime(slot.cancelBy)} IST on ${bookingDate(slot.cancelBy)}`
                  : 'Cancellation deadline passed'}
              </p>
              <button type="button" disabled={busy || !slot.canCancel}
                onClick={() => change(() => cancel(slot.id))}
                className="bg-surface-container-lowest text-on-surface px-gutter-md py-1.5 rounded font-label disabled:opacity-50">
                Cancel slot
              </button>
            </div>
          </section>
        ))}
        <section className="flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-end justify-between gap-gutter-sm">
            <h1 className="font-headline text-headline-lg-mobile uppercase">Daily Workout Slots</h1>
            {data && (
              <label className="flex flex-col gap-1 text-body-sm">
                Workout date (IST)
                <input type="date" value={date || data.date} min={data.availableDates[0]}
                  max={data.availableDates.at(-1)} disabled={busy}
                  onChange={event => { setError(''); setDate(event.target.value); }}
                  className="rounded border border-outline-variant bg-surface-container text-on-surface [color-scheme:dark]" />
              </label>
            )}
          </div>
          {error ? (
            <p role="alert">{error} <button type="button"
              onClick={() => { setError(''); setDate(''); setVersion(value => value + 1); }}
              className="underline">Try again</button></p>
          ) : !ready ? (
            <p role="status">Loading workout slots…</p>
          ) : data.closed || !data.slots.length ? (
            <p>{data.closed ? 'The gym is closed on this date.' : 'No upcoming workout slots on this date.'}</p>
          ) : (
            <>
              {!data.canBook && <p>An active membership is required to book. <Link to="/portal/plans" className="underline">View plans</Link></p>}
              {data.slots.map(slot => {
                const remaining = slot.capacity - slot.bookedCount;
                const label = slot.booked ? 'Booked' : remaining <= 0 ? 'Full'
                  : !slot.covered && data.canBook ? 'Outside plan dates' : 'Book slot';
                return (
                  <article key={slot.id}
                    className="bg-surface-container border border-outline-variant rounded-md p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
                    <div>
                      <h2 className="font-title text-title-md">{bookingRange(slot)}</h2>
                      <p className="text-body-sm text-on-surface-variant">
                        {slot.bookedCount} / {slot.capacity} booked • {remaining} spots left
                      </p>
                    </div>
                    <button type="button" disabled={busy || slot.booked || remaining <= 0 || !slot.covered}
                      onClick={() => change(() => book(data.date, slot.id))}
                      className="px-gutter-md py-2 rounded font-label bg-primary text-on-primary disabled:bg-surface-container-highest disabled:text-on-surface-variant">
                      {label}
                    </button>
                  </article>
                );
              })}
            </>
          )}
        </section>
      </div>
    </PortalShell>
  );
}
