import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { PortalShell } from '../components/BrandShell';
import MembershipDetails from '../components/MembershipDetails';
import { AlertCircleIcon, CheckCircleIcon } from '../components/Icons';
import { apiRequest, useAuth } from '../context/AuthContext';
import { loadCheckout } from '../payments/checkout';
import { MEMBERSHIP_PLANS } from '../data/fixtures';

export default function PlansPage() {
  const { user } = useAuth();
  const storageKey = `iron-heart-order:${user.email ?? user.phone}`;
  const [selectedCode, setSelectedCode] = useState(MEMBERSHIP_PLANS[1].code);
  const [checkoutState, setCheckoutState] = useState('idle');
  const [orderId, setOrderId] = useState(() => sessionStorage.getItem(storageKey));
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [membership, setMembership] = useState(undefined);
  const [membershipError, setMembershipError] = useState(false);
  const checkoutOpen = useRef(false);
  const selectedPlan = MEMBERSHIP_PLANS.find(plan => plan.code === selectedCode);
  const hasActivePlan = membership?.status === 'active';

  async function loadMembership() {
    setMembershipError(false);
    try {
      const result = await apiRequest('payments/membership');
      setMembership(result.membership);
    } catch {
      setMembershipError(true);
    }
  }

  async function updateStatus(status) {
    showStatus(status);
    if (status === 'captured') {
      sessionStorage.removeItem(storageKey);
      await loadMembership();
      toast.success('Payment confirmed.', { id: 'payment-confirmed' });
    }
  }

  function showStatus(status) {
    const state = status === 'captured' ? 'success' : status;
    setCheckoutState(state);
    setMessage({
      success: 'Payment confirmed.',
      pending: 'Waiting for Razorpay to confirm capture. Check the status again shortly.',
      failed: 'The payment failed. You can try again.',
      cancelled: 'Checkout was closed. You can check this order or start another payment.',
    }[state]);
  }

  async function checkStatus(id = orderId) {
    setBusy(true);
    try {
      const result = await apiRequest(`payments/orders/${id}`);
      await updateStatus(result.status);
      return result.status;
    } catch (error) {
      if (error.status === 404) {
        sessionStorage.removeItem(storageKey);
        setOrderId(null);
        setCheckoutState('idle');
        return;
      }
      setCheckoutState('pending');
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function cancelOrder(id = orderId) {
    const result = await apiRequest('payments/cancel', 'POST', { orderId: id });
    await updateStatus(result.status);
  }

  async function closePendingOrder() {
    setBusy(true);
    try {
      await cancelOrder();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (orderId) {
      checkStatus(orderId).then(status => {
        if (status !== 'captured') loadMembership();
      });
    } else {
      loadMembership();
    }
  }, []);

  async function startCheckout() {
    if (checkoutOpen.current || busy || hasActivePlan) return;
    checkoutOpen.current = true;
    setBusy(true);
    setCheckoutState('pending');
    setMessage('Opening Razorpay…');
    let settled = false;
    try {
      const Razorpay = await loadCheckout();
      const order = await apiRequest('payments/create-order', 'POST', { planCode: selectedCode });
      setOrderId(order.orderId);
      sessionStorage.setItem(storageKey, order.orderId);

      async function finish(action) {
        if (settled) return;
        settled = true;
        try {
          await action();
        } catch (error) {
          setCheckoutState('pending');
          setMessage(error.message);
          toast.error(error.message);
        } finally {
          checkoutOpen.current = false;
          setBusy(false);
        }
      }

      const checkout = new Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amountPaise,
        currency: order.currency,
        name: 'IRON HEART',
        description: selectedPlan.name + ' membership (test)',
        prefill: { email: user.email ?? undefined, contact: user.phone ?? undefined, name: user.name },
        retry: { enabled: false },
        modal: {
          ondismiss: () => finish(() => cancelOrder(order.orderId)),
        },
        handler: result => finish(async () => {
          setMessage('Confirming your payment…');
          const verified = await apiRequest('payments/verify', 'POST', result);
          await updateStatus(verified.status);
        }),
      });
      checkout.on('payment.failed', () => finish(() => {
        showStatus('failed');
        toast.error('Payment failed. You can try again.');
      }));
      checkout.open();
    } catch (error) {
      setCheckoutState('failed');
      setMessage(error.message);
      toast.error(error.message);
      if (error.status === 409) await loadMembership();
      checkoutOpen.current = false;
      setBusy(false);
    }
  }

  return (
    <PortalShell>
      <div className="flex flex-col gap-gutter-lg">
        {/* Checkout status */}
        {checkoutState !== 'idle' && (
          <section
            aria-label="Checkout status"
            aria-live="polite"
            className={`rounded-md p-gutter-md flex flex-col gap-gutter-sm border ${
              checkoutState === 'pending'
                ? 'bg-warning-container border-warning text-on-warning-container'
                : checkoutState === 'success'
                ? 'bg-success-container border-success text-on-success-container'
                : 'bg-error-container border-error text-on-error-container'
            }`}
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="inline-flex items-center gap-1.5 bg-surface-container-lowest px-gutter-sm py-1 rounded-full font-label text-label-md">
                {checkoutState === 'success' ? (
                  <CheckCircleIcon className="w-4 h-4" />
                ) : (
                  <AlertCircleIcon className="w-4 h-4" />
                )}
                <span>Checkout {checkoutState.toUpperCase()}</span>
              </span>
              {orderId && <span className="font-mono text-label-sm break-all">{orderId}</span>}
            </div>
            <p className="text-body-sm">{message}</p>
            {orderId && !busy && checkoutState !== 'success' && (
              <div className="flex flex-wrap gap-gutter-md">
                <button type="button" onClick={() => checkStatus()} className="underline">
                  Check payment status
                </button>
                {checkoutState === 'pending' && (
                  <button type="button" onClick={closePendingOrder} className="underline">
                    Close checkout
                  </button>
                )}
              </div>
            )}
          </section>
        )}

        {membershipError ? (
          <p role="alert" className="text-body-sm">
            Could not load your membership.{' '}
            <button type="button" onClick={loadMembership} className="underline">Try again</button>
          </p>
        ) : membership === undefined ? (
          <p role="status">Loading your membership…</p>
          ) : hasActivePlan ? (
          <section aria-label="Your membership" className="bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <h1 className="font-headline text-headline-md uppercase">Your Membership</h1>
              <span className="rounded-full px-3 py-1 bg-success-container text-on-success-container font-label text-label-sm">Active</span>
            </div>
            <MembershipDetails membership={membership} />
            <div className="flex flex-wrap gap-gutter-sm">
              <Link to="/portal" className="px-gutter-md py-2 rounded bg-primary text-on-primary font-label">
                Member Dashboard
              </Link>
              <Link to="/portal/book" className="px-gutter-md py-2 rounded border border-outline-variant font-label">
                Book a Workout
              </Link>
            </div>
          </section>
        ) : null}
        {!membershipError && membership !== undefined && (
          <section className="flex flex-col gap-gutter-md">
            <div>
              <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg uppercase text-on-surface">
                Choose Prepaid Plan
              </h1>
              {hasActivePlan && (
                <p className="text-body-sm text-on-surface-variant">
                  You can browse plans now and purchase another after your current membership expires.
                </p>
              )}
            </div>

            <fieldset disabled={busy} className="flex flex-col gap-gutter-sm">
              <legend className="sr-only">Membership Plans</legend>
              {MEMBERSHIP_PLANS.map((plan) => {
                const isSelected = selectedCode === plan.code;
                return (
                  <label
                    key={plan.code}
                    className={`bg-surface-container rounded-md p-gutter-md flex items-center justify-between gap-gutter-md cursor-pointer hover:bg-surface-container-high focus-within:outline focus-within:outline-2 focus-within:outline-focus-ring ${
                      isSelected ? 'border-2 border-secondary' : 'border border-outline-variant'
                    }`}
                  >
                    <div className="flex items-center gap-gutter-sm">
                      <input
                        type="radio"
                        name="plan"
                        value={plan.code}
                        checked={isSelected}
                        onChange={() => setSelectedCode(plan.code)}
                        className="text-primary bg-surface-container-lowest border-outline focus:ring-focus-ring"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-gutter-xs">
                          <p className="font-headline text-headline-sm uppercase text-on-surface">
                            {plan.name} • {plan.durationLabel}
                          </p>
                          {isSelected && (
                            <span className="bg-secondary-container text-on-secondary-container px-2 py-0.5 rounded-full font-label text-label-sm">
                              Selected
                            </span>
                          )}
                          {!isSelected && plan.badge && (
                            <span className="bg-tertiary-container text-on-tertiary-container px-2 py-0.5 rounded-full font-label text-label-sm">
                              {plan.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-body-sm text-on-surface-variant">{plan.summary}</p>
                      </div>
                    </div>
                    <span className="font-headline text-headline-md text-on-surface tabular-nums shrink-0">
                      {plan.priceFormatted}
                    </span>
                  </label>
                );
              })}
            </fieldset>

            {/* Stitch Order Summary Box */}
            <div className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between text-body-md">
                <span className="text-on-surface-variant">
                  Prepaid Total ({selectedPlan.name} • {selectedPlan.durationLabel})
                </span>
                <span className="font-headline text-headline-md text-on-surface tabular-nums">
                  {selectedPlan.priceFormatted}
                </span>
              </div>
              <button
                type="button"
                onClick={startCheckout}
                disabled={busy || hasActivePlan || (orderId && checkoutState === 'pending')}
                className="w-full inline-flex items-center justify-center gap-gutter-sm bg-primary text-on-primary px-gutter-lg py-3.5 rounded font-label text-label-lg hover:bg-primary-container disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus-ring focus-visible:outline-offset-2"
              >
                <span>{hasActivePlan ? 'Available after your plan expires' : busy ? 'Working…' : `Pay ${selectedPlan.priceFormatted} with Razorpay`}</span>
              </button>
            </div>
          </section>
        )}
      </div>
    </PortalShell>
  );
}
