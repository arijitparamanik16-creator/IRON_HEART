import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { BrandLogo } from '../components/BrandShell';
import { authRequest, SessionStatus, useAuth } from '../context/AuthContext';

const inputClass = 'w-full rounded border border-outline-variant bg-surface-container-lowest text-on-surface focus:border-focus-ring focus:ring-focus-ring';
const buttonClass = 'rounded bg-primary px-4 py-3 font-label text-on-primary hover:bg-primary-container disabled:opacity-50';

export default function LoginPage({ mode = 'login' }) {
  const { user, status, setUser } = useAuth();
  const navigate = useNavigate();
  const [attempt, setAttempt] = useState(null);
  const [clock, setClock] = useState(Date.now);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (mode !== 'verify' || status !== 'ready' || user) return;
    let active = true;
    authRequest('otp').then(result => {
      if (active) setAttempt(result);
    }).catch(failure => {
      if (!active) return;
      if (failure.status === 401) navigate('/signup', { replace: true });
      else setError('Could not load your verification. Try refreshing this page.');
    });
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => { active = false; clearInterval(timer); };
  }, [mode, status, user, navigate]);

  async function run(action) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (failure) {
      if (failure.data?.expiresAt) setAttempt(failure.data);
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    return run(async () => {
      if (mode === 'signup') {
        await authRequest('signup/start', 'POST', data);
        toast.success('Verification code sent.');
        navigate('/verify-otp');
      } else if (mode === 'verify' && !attempt?.verified) {
        setAttempt(await authRequest('otp/verify', 'POST', data));
      } else {
        const endpoint = mode === 'login' ? 'login' : 'signup/complete';
        const result = await authRequest(endpoint, 'POST', data);
        setUser(result.user);
      }
    });
  }

  if (status !== 'ready') return <SessionStatus />;
  if (user) return <Navigate to="/portal" replace />;

  const seconds = timestamp => Math.max(0, Math.ceil((Date.parse(timestamp) - clock) / 1000));
  const remaining = attempt?.expiresAt ? seconds(attempt.expiresAt) : 0;
  const resend = attempt?.resendAt ? seconds(attempt.resendAt) : 0;
  const locked = attempt?.attemptsRemaining === 0;
  const title = mode === 'login' ? 'Member Sign-In' : mode === 'signup' ? 'Create an Account'
    : attempt?.verified ? 'Set Up Your Account' : 'Verify Your Email';

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-gutter-lg px-gutter-md py-gutter-lg">
      <header className="flex items-center justify-between"><BrandLogo /><Link to="/" className="text-body-sm underline">Back</Link></header>
      <section className="rounded-md border border-outline-variant bg-surface-container p-gutter-lg">
        <h1 className="font-headline text-headline-lg-mobile uppercase">{title}</h1>
        {mode === 'signup' && (
          <p className="mt-2 text-body-sm text-on-surface-variant">
            We’ll email you a verification code. Existing members can use their original account email to set a password.
          </p>
        )}
        {mode === 'verify' && attempt && (
          <p className="mt-2 break-all text-body-sm text-on-surface-variant">
            {attempt.verified ? 'Verified email' : 'Code sent to'} {attempt.email}
          </p>
        )}
        {error && <p role="alert" className="mt-gutter-sm rounded bg-error-container p-3 text-on-error-container">{error}</p>}
        {mode === 'verify' && !attempt ? (
          <p role="status" className="mt-4">{error ? <Link to="/signup" className="underline">Start signup again</Link> : 'Loading verification…'}</p>
        ) : (
          <form key={attempt?.verified ? 'details' : mode} onSubmit={submit} className="mt-gutter-md flex flex-col gap-gutter-sm">
            {mode === 'login' && (
              <label className="space-y-1">Email or phone number
                <input name="identifier" required maxLength={254} autoComplete="username" className={inputClass} />
              </label>
            )}
            {mode === 'signup' && (
              <label className="space-y-1">Email address
                <input name="email" type="email" required maxLength={254} autoComplete="email" className={inputClass} />
              </label>
            )}
            {mode === 'verify' && !attempt.verified && (
              <>
                <label className="space-y-1">Six-digit verification code
                  <input name="code" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6}
                    autoComplete="one-time-code" disabled={locked} className={inputClass + ' font-mono tracking-widest'} />
                </label>
                <div className="flex flex-wrap justify-between gap-2 text-body-sm">
                  <span>{locked ? 'Attempt limit reached' : remaining ? `Expires in ${remaining}s` : 'Code expired'}</span>
                  <button type="button" disabled={busy || resend > 0 || locked} className="underline disabled:opacity-50"
                    onClick={() => run(async () => {
                      setAttempt(await authRequest('otp/resend', 'POST'));
                      toast.success('New verification code sent.');
                    })}>{resend ? `Resend in ${resend}s` : 'Resend code'}</button>
                </div>
              </>
            )}
            {attempt?.verified && (
              <>
                <label className="space-y-1">Full name
                  <input name="name" required maxLength={100} autoComplete="name" className={inputClass} />
                </label>
                <label className="space-y-1">Phone number (optional)
                  <input name="phone" type="tel" maxLength={32} autoComplete="tel" placeholder="+91 …" className={inputClass} />
                </label>
              </>
            )}
            {(mode === 'login' || attempt?.verified) && (
              <label className="space-y-1">Password
                <input name="password" type="password" required minLength={attempt?.verified ? 5 : undefined}
                  maxLength={128} autoComplete={attempt?.verified ? 'new-password' : 'current-password'} className={inputClass} />
                {attempt?.verified && <span className="block text-body-sm text-on-surface-variant">Use at least 5 characters.</span>}
              </label>
            )}
            <button disabled={busy || (mode === 'verify' && !attempt.verified && (!remaining || locked))}
              className={buttonClass}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign In'
                : mode === 'signup' ? 'Send Verification Code' : attempt.verified ? 'Finish Setup' : 'Verify Email'}</button>
          </form>
        )}
        <nav aria-label="Authentication" className="mt-gutter-md flex flex-wrap gap-4 text-body-sm">
          {mode !== 'login' && <Link to="/login" className="underline">Sign in</Link>}
          {mode === 'login' && <Link to="/signup" className="underline">Create an account or set a password</Link>}
          {mode === 'verify' && <Link to="/signup" className="underline">Use a different email</Link>}
        </nav>
      </section>
    </main>
  );
}
