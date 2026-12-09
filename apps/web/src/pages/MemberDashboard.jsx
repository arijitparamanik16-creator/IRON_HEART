import { useEffect, useState } from "react";
import { apiRequest, useAuth } from "../context/AuthContext";
import { Link } from "react-router-dom";
import { PortalShell } from "../components/BrandShell";
import memberHero from "../assets/member-training-hero.webp";
import kettlebellHero from "../assets/member-kettlebell-hero.webp";
import beltHero from "../assets/member-lifting-belt-hero.webp";
import bookingPhoto from "../assets/booking-floor.webp";
import MembershipDetails from "../components/MembershipDetails";
import { CalendarIcon, CheckCircleIcon, ClockIcon } from "../components/Icons";
import { INITIAL_ANNOUNCEMENTS } from "../data/fixtures";
import {
  bookingDate,
  bookingRange,
  bookingTime,
  useBookings,
} from "../payments/useBookings";

export default function MemberDashboard() {
  const { user } = useAuth();
  const { bookings, bookingError, busy, refresh, cancel } = useBookings();
  const [membership, setMembership] = useState(undefined);
  const [membershipError, setMembershipError] = useState(false);
  useEffect(() => {
    let active = true;
    apiRequest("payments/membership")
      .then((result) => {
        if (active) setMembership(result.membership);
      })
      .catch(() => {
        if (active) setMembershipError(true);
      });
    return () => {
      active = false;
    };
  }, []);
  const publishedAnnouncements = INITIAL_ANNOUNCEMENTS.filter(
    (a) => a.status === "published",
  );

  return (
    <PortalShell wide>
      <div className="flex flex-col gap-gutter-lg">
        <section className="relative isolate overflow-hidden rounded-lg border border-white/10 bg-surface-container-lowest">
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-20 overflow-hidden"
          >
            <div className="member-hero-photos flex h-full">
              {[memberHero, kettlebellHero, beltHero, memberHero].map(
                (photo, index) => (
                  <img
                    key={index}
                    src={photo}
                    alt=""
                    fetchPriority={index === 0 ? "high" : undefined}
                    className="h-full w-full shrink-0 object-cover object-[65%_43%]"
                  />
                ),
              )}
            </div>
          </div>
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black via-black/[0.65] to-black/[0.15]" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/70 via-transparent to-transparent" />

          <div className="flex min-h-[20rem] flex-col items-start justify-end gap-gutter-sm p-gutter-lg sm:min-h-[25rem] sm:p-10">
            <p className="border-l-2 border-red-500 pl-3 font-label text-xs font-bold uppercase tracking-[0.2em] text-white/[0.85]">
              Member Home
            </p>
            <h1 className="max-w-[12ch] break-words font-headline text-[clamp(3.5rem,9vw,6rem)] font-extrabold uppercase leading-[0.9] tracking-tight text-white">
              Welcome back,
              <br />
              {user.name.trim().split(/\s+/)[0]}.
            </h1>
            <div className="flex flex-wrap gap-gutter-sm pt-2">
              <Link
                to={
                  membership?.status === "active"
                    ? "/portal/book"
                    : "/portal/plans"
                }
                className="inline-flex items-center gap-2 rounded bg-primary text-on-primary px-gutter-md py-2.5 font-label hover:bg-primary-container"
              >
                {membership?.status === "active"
                  ? "Book a Workout"
                  : "View Plans"}
              </Link>
              <Link
                to="/portal/account"
                className="inline-flex items-center rounded border border-white/40 bg-black/30 text-white px-gutter-md py-2.5 font-label hover:bg-black/60"
              >
                My Account
              </Link>
            </div>
          </div>
        </section>

        {/* Current Plan + Upcoming Bookings Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
          {/* Current Plan Card */}
          <section className="lg:col-span-5 bg-gradient-to-br from-surface-container to-surface-container-low border border-outline-variant rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md uppercase text-on-surface-variant">
                  Current Membership
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm uppercase">
                  <CheckCircleIcon className="w-3.5 h-3.5" />
                  {membership?.status ?? (membership === null ? "None" : "—")}
                </span>
              </div>

              {membership ? (
                <MembershipDetails membership={membership} />
              ) : (
                <p role="status">
                  {membershipError
                    ? "Could not load membership. Refresh to try again."
                    : membership === null
                      ? "Choose a plan to start a membership."
                      : "Loading membership…"}
                </p>
              )}
            </div>

            <Link
              to="/portal/plans"
              className="w-full inline-flex items-center justify-center bg-surface-container-high border border-outline-variant text-on-surface px-gutter-md py-2.5 rounded font-label text-label-md hover:bg-surface-container-highest"
            >
              View Membership Plans
            </Link>
          </section>

          {/* Upcoming Bookings */}
          <section className="lg:col-span-7 bg-surface-container border border-outline-variant rounded-lg overflow-hidden flex flex-col gap-gutter-md">
            <div className="relative isolate flex min-h-32 flex-wrap items-end justify-between gap-gutter-sm bg-surface-dim p-gutter-lg">
              <img
                src={bookingPhoto}
                alt=""
                loading="lazy"
                decoding="async"
                className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
              />
              <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/50 to-black/25" />
              <h2 className="font-headline text-headline-md uppercase text-on-surface">
                Upcoming Workout Bookings
              </h2>
              <Link
                to="/portal/book"
                className="font-label text-label-md text-on-secondary-container bg-secondary-container px-2.5 py-1 rounded"
              >
                + Book Slot
              </Link>
            </div>

            <div className="px-gutter-lg pb-gutter-lg">
              {bookingError ? (
                <p role="alert">
                  {bookingError}{" "}
                  <button type="button" onClick={refresh} className="underline">
                    Try again
                  </button>
                </p>
              ) : !bookings ? (
                <p role="status">Loading bookings…</p>
              ) : bookings.length === 0 ? (
                <div className="bg-surface-container-low border border-outline-variant rounded p-gutter-lg text-center text-body-md text-on-surface-variant">
                  No upcoming workout slots booked. Pick an open IST slot to
                  reserve your spot.
                </div>
              ) : (
                <div className="flex flex-col gap-gutter-sm">
                  {bookings.map((booking) => (
                    <div
                      key={booking.id}
                      className="bg-surface-container-low border border-outline-variant rounded p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm"
                    >
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2 text-on-surface font-title text-title-md">
                          <CalendarIcon className="w-4 h-4 text-primary" />
                          <span>{bookingDate(booking.startsAt)}</span>
                        </div>
                        <div className="flex items-center gap-2 text-body-sm text-on-surface-variant">
                          <ClockIcon className="w-3.5 h-3.5" />
                          <span className="font-mono">
                            {bookingRange(booking)} IST
                          </span>
                          <span>
                            •{" "}
                            {booking.canCancel
                              ? `Cancel before ${bookingTime(booking.cancelBy)} IST on ${bookingDate(booking.cancelBy)}`
                              : "Cancellation deadline passed"}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy || !booking.canCancel}
                        onClick={() => cancel(booking.id)}
                        className="self-start sm:self-center px-3 py-1.5 rounded border border-outline text-label-md text-on-surface hover:bg-error-container hover:border-error hover:text-on-error-container disabled:opacity-50"
                      >
                        Cancel booking
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Published Announcements Feed (Newest First) */}
        <section className="bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-headline-md uppercase text-on-surface">
                Gym Announcements (Preview)
              </h2>
              <p className="text-body-sm text-on-surface-variant">
                Showing published announcements, newest first (Asia/Kolkata).
              </p>
            </div>
            <span className="font-mono text-label-sm px-2 py-1 rounded bg-surface-container-low border border-outline-variant text-on-surface-variant">
              {publishedAnnouncements.length} Published
            </span>
          </div>

          {publishedAnnouncements.length === 0 ? (
            <p className="text-body-md text-on-surface-variant">
              No published announcements right now.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
              {publishedAnnouncements.map((item) => (
                <article
                  key={item.id}
                  className="bg-surface-container-low border border-outline-variant rounded p-gutter-md flex flex-col justify-between gap-gutter-sm"
                >
                  <div className="flex flex-col gap-1.5">
                    <span className="font-mono text-label-sm text-on-surface-variant">
                      {item.publishedAtIst}
                    </span>
                    <h3 className="font-title text-title-md text-on-surface">
                      {item.title}
                    </h3>
                    <p className="text-body-sm text-on-surface-variant">
                      {item.body}
                    </p>
                  </div>
                  <span className="text-label-sm text-on-surface-variant">
                    — {item.author}
                  </span>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </PortalShell>
  );
}
