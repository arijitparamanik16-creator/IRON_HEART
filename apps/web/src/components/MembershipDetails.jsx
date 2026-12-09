const formatDate = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  dateStyle: 'medium',
});
const formatPrice = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export default function MembershipDetails({ membership }) {
  return (
    <>
      <h2 className="font-headline text-display-md-mobile uppercase text-on-surface">
        {membership.name}
      </h2>
      <p className="text-body-md text-on-surface-variant">
        {membership.months} calendar {membership.months === 1 ? 'month' : 'months'}
        {' · '}{formatPrice.format(membership.amountPaise / 100)} prepaid
      </p>
      <dl className="grid grid-cols-2 gap-gutter-sm pt-gutter-sm border-t border-outline-variant text-body-sm">
        <div>
          <dt className="text-on-surface-variant">Start Date (IST)</dt>
          <dd className="font-mono text-on-surface mt-0.5">{formatDate.format(new Date(membership.startsAt))}</dd>
        </div>
        <div>
          <dt className="text-on-surface-variant">Expiry Date (IST)</dt>
          <dd className="font-mono text-on-surface mt-0.5">{formatDate.format(new Date(membership.expiresAt))}</dd>
        </div>
      </dl>
    </>
  );
}
