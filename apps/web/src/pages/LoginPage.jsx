import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { BrandLogo } from '../components/BrandShell';
import { authRequest, SessionStatus, useAuth } from '../context/AuthContext';

const inputClass = 'w-full rounded border border-outline-variant bg-surface-container-lowest text-on-surface focus:border-focus-ring focus:ring-focus-ring';
const buttonClass = 'rounded bg-primary px-4 py-3 font-label text-on-primary hover:bg-primary-container disabled:opacity-50';

export default function LoginPage({ mode = 'login' }) {
  const { user, status, setUser } = useAuth();
  const signup = mode === 'signup';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      const result = await authRequest(signup ? 'signup' : 'login', 'POST', data);
      setUser(result.user);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  if (status !== 'ready') return <SessionStatus />;
  if (user) return <Navigate to="/portal" replace />;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-gutter-lg px-gutter-md py-gutter-lg">
      <header className="flex items-center justify-between"><BrandLogo /><Link to="/" className="text-body-sm underline">Back</Link></header>
      <section className="rounded-md border border-outline-variant bg-surface-container p-gutter-lg">
        <h1 className="font-headline text-headline-lg-mobile uppercase">
          {signup ? 'Create an Account' : 'Member Sign-In'}
        </h1>
        {error && <p role="alert" className="mt-gutter-sm rounded bg-error-container p-3 text-on-error-container">{error}</p>}
        <form onSubmit={submit} className="mt-gutter-md flex flex-col gap-gutter-sm">
          {signup && (
            <label className="space-y-1">Full name
              <input name="name" required maxLength={100} autoComplete="name" className={inputClass} />
            </label>
          )}
          <label className="space-y-1">Email or phone number
            <input name="identifier" required maxLength={254} autoComplete="username" className={inputClass} />
          </label>
          <label className="space-y-1">Password
            <input name="password" type="password" required minLength={signup ? 5 : undefined}
              maxLength={128} autoComplete={signup ? 'new-password' : 'current-password'} className={inputClass} />
            {signup && <span className="block text-body-sm text-on-surface-variant">Use at least 5 characters.</span>}
          </label>
          <button disabled={busy} className={buttonClass}>
            {busy ? 'Please wait…' : signup ? 'Create Account' : 'Sign In'}
          </button>
        </form>
        <nav aria-label="Authentication" className="mt-gutter-md flex flex-wrap gap-4 text-body-sm">
          {signup ? <Link to="/login" className="underline">Sign in</Link>
            : <Link to="/signup" className="underline">Create an account</Link>}
        </nav>
      </section>
    </main>
  );
}
