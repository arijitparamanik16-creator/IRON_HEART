import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PortalShell } from '../components/BrandShell';
import { apiRequest, useAuth } from '../context/AuthContext';

const dateTime = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short',
});
const statusLabel = {
  captured: 'Paid', pending: 'Pending', failed: 'Failed', cancelled: 'Cancelled',
  refunded: 'Refunded', partially_refunded: 'Partially refunded',
};
const statusStyle = {
  captured: 'bg-success-container text-on-success-container',
  pending: 'bg-warning-container text-on-warning-container',
  failed: 'bg-error-container text-on-error-container',
};
const formatMoney = (paise, currency) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency, maximumFractionDigits: 2,
}).format(paise / 100);

function TransactionRow({ transaction }) {
  const { orderId, paymentId, planName, amountPaise, refundedPaise, status, createdAt, capturedAt, currency } = transaction;
  return (
    <li className="rounded-md border border-outline-variant bg-surface-container-low p-gutter-md">
      <details>
        <summary className="cursor-pointer rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus-ring">
          <span className="inline-flex w-[calc(100%-1.25rem)] flex-wrap items-start justify-between gap-gutter-sm align-top">
            <span>
              <span className="block font-title text-title-md">{planName}</span>
              <time dateTime={capturedAt ?? createdAt} className="text-body-sm text-on-surface-variant">
                {dateTime.format(new Date(capturedAt ?? createdAt))} IST
              </time>
            </span>
            <span className="flex items-center gap-gutter-sm">
              <span className={`rounded-full px-2 py-1 text-label-sm ${statusStyle[status] ?? 'bg-surface-container-high text-on-surface-variant'}`}>
                {statusLabel[status] ?? status}
              </span>
              <span className="font-label tabular-nums">{formatMoney(amountPaise, currency)}</span>
            </span>
          </span>
        </summary>
        <dl className="mt-gutter-sm pt-gutter-sm border-t border-outline-variant text-body-sm space-y-2">
          <div><dt className="text-on-surface-variant">Order ID</dt><dd className="font-mono break-all">{orderId}</dd></div>
          {paymentId && <div><dt className="text-on-surface-variant">Payment ID</dt><dd className="font-mono break-all">{paymentId}</dd></div>}
          {refundedPaise > 0 && <div><dt className="text-on-surface-variant">Refunded amount</dt><dd>{formatMoney(refundedPaise, currency)}</dd></div>}
        </dl>
      </details>
    </li>
  );
}

export default function MemberAccount() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setResult(null);
    setError('');
    apiRequest(`payments/history?page=${page}`).then(data => {
      if (active) setResult(data);
    }).catch(() => {
      if (active) setError('Could not load your transaction history.');
    });
    return () => { active = false; };
  }, [page, retry]);

  return (
    <PortalShell>
      <div className="flex flex-col gap-gutter-lg">
        <header className="rounded-md border border-outline-variant border-l-4 border-l-primary bg-surface-container p-gutter-lg">
          <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg uppercase">My Account</h1>
          <dl className="mt-gutter-md grid gap-gutter-md sm:grid-cols-3">
            {[
              ['Name', user.name],
              ['Email', user.email ?? '—'],
              ['Phone number', user.phone || 'Not provided'],
            ].map(([label, value]) => (
              <div key={label} className="min-w-0 rounded border border-outline-variant bg-surface-container-low p-3">
                <dt className="text-label-sm text-on-surface-variant">{label}</dt>
                <dd className="mt-1 break-words font-label">{value}</dd>
              </div>
            ))}
          </dl>
        </header>
        <section aria-labelledby="transaction-history" className="flex flex-col gap-gutter-md">
          <h2 id="transaction-history" className="font-headline text-headline-md uppercase">Transaction History</h2>
          {error ? (
            <p role="alert">{error} <button type="button" className="underline" onClick={() => setRetry(value => value + 1)}>Try again</button></p>
          ) : !result ? (
            <p role="status" className="text-on-surface-variant">Loading transactions…</p>
          ) : result.transactions.length ? (
            <ul className="space-y-gutter-sm">
              {result.transactions.map(transaction => <TransactionRow key={transaction.orderId} transaction={transaction} />)}
            </ul>
          ) : (
            <div className="rounded-md border border-outline-variant bg-surface-container-low p-gutter-md">
              <p>{page === 1 ? 'No transactions yet.' : 'No transactions on this page.'}</p>
              {page === 1 && <Link to="/portal/plans" className="mt-2 inline-block underline">Browse plans</Link>}
            </div>
          )}
          {(page > 1 || result?.hasMore) && (
            <nav aria-label="Transaction history pages" className="flex items-center justify-end gap-gutter-sm text-label-md">
              <button type="button" disabled={page === 1 || (!error && !result)} onClick={() => setPage(page - 1)}
                className="rounded border border-outline-variant px-3 py-2 disabled:opacity-50">Previous</button>
              <span>Page {page}</span>
              <button type="button" disabled={!result?.hasMore} onClick={() => setPage(page + 1)}
                className="rounded border border-outline-variant px-3 py-2 disabled:opacity-50">Next</button>
            </nav>
          )}
        </section>
      </div>
    </PortalShell>
  );
}
