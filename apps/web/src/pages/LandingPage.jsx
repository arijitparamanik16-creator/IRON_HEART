import { Link } from 'react-router-dom';
import { PublicShell } from '../components/BrandShell';
import { CheckCircleIcon } from '../components/Icons';
import { GYM_HOURS, MEMBERSHIP_PLANS } from '../data/fixtures';
import clubHero from '../assets/premium-club-hero.webp';
import strengthPhoto from '../assets/strength-zone.webp';
import conditioningPhoto from '../assets/conditioning-zone.webp';
import gymFloor from '../assets/iron-heart-hero.jpg';

const zones = [
  { name: 'Strength & Barbell', photo: strengthPhoto, alt: 'An athlete grips a loaded barbell on the strength floor',
    description: 'Power racks, calibrated plates, and lifting platforms for focused strength work.' },
  { name: 'Turf & Conditioning', photo: conditioningPhoto, alt: 'An athlete drives a sled along an indoor turf lane',
    description: 'Indoor turf, sled work, and conditioning equipment for speed and endurance.' },
];

export default function LandingPage() {
  return (
    <PublicShell>
      <section className="relative isolate overflow-hidden border-b border-white/10 bg-surface-dim">
        <img src={clubHero} alt="" fetchPriority="high"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-[62%_center] sm:object-center" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black via-black/75 to-black/[0.35] lg:to-black/[0.15]" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/[0.55] to-transparent" />
        <div className="mx-auto flex min-h-[min(44rem,85svh)] max-w-7xl flex-col justify-center px-gutter-md py-20 sm:px-page-margin">
          <div className="max-w-3xl text-white">
            <p className="mb-5 border-l-2 border-red-500 pl-3 font-label text-xs font-bold uppercase tracking-[0.2em]">
              Strength &amp; Conditioning Club
            </p>
            <h1 className="font-headline text-[clamp(3.9rem,10vw,8.5rem)] font-extrabold uppercase leading-[0.83] tracking-tight">
              Train with<br />intent.
            </h1>
            <p className="mt-6 max-w-md text-body-lg text-white/[0.85]">
              Lift on dedicated platforms. Condition on indoor turf. Reserve your workout in a club capped at {GYM_HOURS.slotCapacity} members per slot.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#plans" className="rounded bg-primary px-6 py-3 font-label text-on-primary hover:bg-primary-container">
                Explore Memberships
              </a>
              <Link to="/login" className="rounded border border-white/40 bg-black/30 px-6 py-3 font-label text-white hover:bg-black/60">
                Member Sign In
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section id="programs" className="mx-auto max-w-7xl scroll-mt-24 px-gutter-md py-14 sm:px-page-margin sm:py-section">
        <div className="mb-gutter-lg flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-headline text-headline-lg-mobile uppercase sm:text-display-md">Training Zones</h2>
          <p className="max-w-xs text-body-md text-on-surface-variant">Dedicated space for heavy lifts and high-output conditioning.</p>
        </div>
        <div className="grid gap-gutter-md md:grid-cols-2">
          {zones.map(zone => (
            <article key={zone.name} className="group relative isolate flex min-h-[19rem] items-end overflow-hidden rounded-lg border border-white/10 bg-surface-container sm:min-h-[24rem]">
              <img src={zone.photo} alt={zone.alt} loading="lazy" decoding="async"
                className="absolute inset-0 -z-20 h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105" />
              <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/[0.55] to-transparent" />
              <div className="p-gutter-lg sm:p-gutter-xl">
                <h3 className="font-headline text-headline-lg-mobile uppercase text-white sm:text-headline-lg">{zone.name}</h3>
                <p className="mt-2 max-w-sm text-body-md text-white/[0.85]">{zone.description}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Prepaid Membership Plans */}
      <section id="plans" className="scroll-mt-24 max-w-7xl mx-auto px-gutter-md sm:px-page-margin py-12 sm:py-section border-b border-outline-variant">
        <div className="flex flex-col gap-gutter-sm mb-gutter-xl">
          <h2 className="font-headline text-headline-lg-mobile sm:text-display-md uppercase text-on-surface">
            Prepaid Memberships
          </h2>
          <p className="text-body-lg text-on-surface-variant max-w-prose">
            One upfront payment in INR. Full access to all training zones and daily workout slot booking. Renew when you’re ready.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch">
          {MEMBERSHIP_PLANS.map((plan) => {
            const borderClass =
              plan.accent === 'primary'
                ? 'border-primary'
                : plan.accent === 'secondary'
                ? 'border-secondary'
                : 'border-outline-variant';

            const pillClass =
              plan.accent === 'primary'
                ? 'bg-primary text-on-primary'
                : plan.accent === 'secondary'
                ? 'bg-secondary-container text-on-secondary-container'
                : plan.accent === 'tertiary'
                ? 'bg-tertiary-container text-on-tertiary-container'
                : 'bg-surface-container-high text-on-surface-variant';

            const ctaClass =
              plan.accent === 'primary'
                ? 'bg-primary text-on-primary hover:bg-primary-container'
                : plan.accent === 'secondary'
                ? 'bg-secondary text-on-secondary hover:bg-secondary-container'
                : 'bg-surface-container-high text-on-surface border border-outline-variant hover:bg-surface-bright';

            return (
              <article
                key={plan.code}
                className={`bg-gradient-to-b from-surface-container to-surface-container-low border ${borderClass} rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-lg`}
              >
                <div className="flex flex-col gap-gutter-md">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                    <h3 className="font-headline text-headline-md uppercase text-on-surface">{plan.name}</h3>
                    <span className={`${pillClass} px-gutter-sm py-0.5 rounded-full font-label text-label-md`}>
                      {plan.badge === 'Best Value' ? 'Best Value' : plan.durationLabel}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <p className="font-headline text-display-md text-on-surface tabular-nums">
                      {plan.priceFormatted}
                    </p>
                    <span className="text-body-sm text-on-surface-variant">for {plan.durationLabel}</span>
                  </div>
                  <p className="text-body-sm text-on-surface-variant">{plan.summary}</p>
                  <ul className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-outline-variant text-body-sm text-on-surface">
                    {plan.perks.map((perk) => (
                      <li key={perk} className="flex items-center gap-gutter-sm">
                        <CheckCircleIcon className="w-4 h-4 text-secondary shrink-0" />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  to="/login"
                  className={`w-full inline-flex items-center justify-center px-gutter-md py-3 rounded font-label text-label-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus-ring focus-visible:outline-offset-2 ${ctaClass}`}
                >
                  Select {plan.name}
                </Link>
              </article>
            );
          })}
        </div>
      </section>

      <section id="hours" className="mx-auto max-w-7xl scroll-mt-24 px-gutter-md py-14 sm:px-page-margin sm:py-section">
        <div className="grid overflow-hidden rounded-lg border border-outline-variant bg-surface-container-low md:grid-cols-2">
          <div className="flex flex-col items-start justify-center gap-gutter-md p-gutter-lg sm:p-gutter-xl">
            <h2 className="font-headline text-headline-lg-mobile uppercase sm:text-headline-lg">Club Hours</h2>
            <p className="font-label text-label-lg text-on-surface">{GYM_HOURS.openTimeIst}–{GYM_HOURS.closeTimeIst} IST</p>
            <Link to="/signup" className="rounded bg-primary px-6 py-3 font-label text-on-primary hover:bg-primary-container">
              Create an Account
            </Link>
          </div>
          <img src={gymFloor} alt="" loading="lazy" decoding="async" className="h-56 w-full object-cover md:h-full md:min-h-72" />
        </div>
      </section>
    </PublicShell>
  );
}
