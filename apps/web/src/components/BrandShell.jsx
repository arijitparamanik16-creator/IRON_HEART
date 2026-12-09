import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  AccountCircleIcon,
  CalendarIcon,
  CloseIcon,
  FitnessCenterIcon,
  MenuIcon,
} from './Icons';

function LogoutButton() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function signOut() {
    setBusy(true);
    setError('');
    try {
      await logout();
      navigate('/', { replace: true });
    } catch {
      setError('Sign-out failed. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button type="button" disabled={busy} onClick={signOut}
        className="px-2.5 py-1 rounded border border-outline-variant font-label text-label-sm text-on-surface-variant hover:text-on-surface">
        {busy ? 'Signing out…' : 'Sign out'}
      </button>
      {error && <p role="alert" className="text-body-sm text-on-surface">{error}</p>}
    </div>
  );
}

export function BrandLogo({ to = '/' }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-gutter-sm rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus-ring focus-visible:outline-offset-2"
    >
      <span className="inline-flex items-center justify-center w-9 h-9 rounded bg-primary text-on-primary">
        <FitnessCenterIcon className="w-5 h-5" />
      </span>
      <span className="font-headline text-headline-md tracking-wide uppercase text-on-surface">
        IRON HEART
      </span>
    </Link>
  );
}

export function PublicShell({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur border-b border-outline-variant">
        <div className="max-w-7xl mx-auto px-gutter-md sm:px-page-margin h-20 flex items-center justify-between gap-gutter-lg">
          <BrandLogo to="/" />

          <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-gutter-lg">
            <a
              href="#programs"
              className="font-label text-label-lg text-on-surface-variant hover:text-on-surface rounded px-1 py-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus-ring"
            >
              Training Zones
            </a>
            <a
              href="#plans"
              className="font-label text-label-lg text-on-surface-variant hover:text-on-surface rounded px-1 py-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus-ring"
            >
              Prepaid Plans
            </a>
            <a
              href="#hours"
              className="font-label text-label-lg text-on-surface-variant hover:text-on-surface rounded px-1 py-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus-ring"
            >
              Club Hours
            </a>
          </nav>

          <div className="hidden lg:flex items-center gap-gutter-sm shrink-0">
            <Link
              to="/login"
              className="inline-flex items-center justify-center shrink-0 bg-surface-container-high text-on-surface border border-outline-variant px-gutter-md py-2.5 rounded font-label text-label-lg hover:bg-surface-bright focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus-ring focus-visible:outline-offset-2"
            >
              Member Sign In
            </Link>
            <a
              href="#plans"
              className="inline-flex items-center justify-center shrink-0 bg-primary text-on-primary px-gutter-lg py-2.5 rounded font-label text-label-lg hover:bg-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus-ring focus-visible:outline-offset-2"
            >
              Join IRON HEART
            </a>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden inline-flex items-center justify-center p-2 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
          >
            {mobileOpen ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-outline-variant bg-surface-container-low px-gutter-md py-gutter-md flex flex-col gap-gutter-sm">
            <a href="#programs" onClick={() => setMobileOpen(false)} className="py-2 text-label-lg text-on-surface-variant hover:text-on-surface">
              Training Zones
            </a>
            <a href="#plans" onClick={() => setMobileOpen(false)} className="py-2 text-label-lg text-on-surface-variant hover:text-on-surface">
              Prepaid Plans
            </a>
            <a href="#hours" onClick={() => setMobileOpen(false)} className="py-2 text-label-lg text-on-surface-variant hover:text-on-surface">
              Club Hours
            </a>
            <Link
              to="/login"
              onClick={() => setMobileOpen(false)}
              className="mt-1 inline-flex items-center justify-center bg-primary text-on-primary px-gutter-md py-2.5 rounded font-label text-label-lg hover:bg-primary-container"
            >
              Member Sign In
            </Link>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-outline-variant bg-surface-dim py-gutter-lg px-gutter-md">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-gutter-sm text-body-sm text-on-surface-variant">
          <p>IRON HEART • Single-Location Strength &amp; Conditioning • All prices in INR (₹) • Times in IST (Asia/Kolkata)</p>
          <p className="font-mono text-label-sm uppercase">IRON HEART Gym</p>
        </div>
      </footer>
    </div>
  );
}

export function PortalShell({ children, wide = false }) {
  const { user } = useAuth();
  const [avatarFailed, setAvatarFailed] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface pb-28">

      {/* Stitch-styled Member Portal Sticky Header */}
      <header className="sticky top-0 z-30 bg-surface border-b border-outline-variant">
        <div className="max-w-3xl mx-auto px-gutter-md h-16 flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm min-w-0">
            {!avatarFailed && user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                onError={() => setAvatarFailed(true)}
                alt={user.name}
                className="w-9 h-9 rounded-full object-cover border border-outline-variant shrink-0"
              />
            ) : (
              <span className="w-9 h-9 rounded-full bg-surface-container-high border border-outline-variant flex items-center justify-center font-label text-label-md text-on-surface shrink-0">
                {user.name.slice(0, 2).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <p className="font-title text-title-md text-on-surface leading-tight truncate">{user.name}</p>
              <p className="text-body-sm text-on-surface-variant font-mono">{user.email ?? user.phone}</p>
            </div>
          </div>

          <div className="flex items-center gap-gutter-sm shrink-0">
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className={`flex-1 w-full mx-auto px-gutter-md py-gutter-lg ${wide ? 'max-w-5xl' : 'max-w-3xl'}`}>{children}</main>

      <nav aria-label="Member Portal Navigation"
        className="fixed bottom-0 inset-x-0 z-30 h-16 bg-surface-container-lowest border-t border-outline-variant">
        <div className="max-w-3xl mx-auto h-full grid grid-cols-4">
          {[
            { to: '/portal', label: 'Home' },
            { to: '/portal/book', label: 'Book Slot', Icon: CalendarIcon },
            { to: '/portal/plans', label: 'Plans', Icon: FitnessCenterIcon },
            { to: '/portal/account', label: 'Account', Icon: AccountCircleIcon },
          ].map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} end
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 border-t-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus-ring ${
                  isActive ? 'text-on-surface border-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface'
                }`
              }>
              {Icon ? <Icon className="w-5 h-5" /> : <span aria-hidden="true" className="text-xl leading-5">⌂</span>}
              <span className="font-label text-label-md">{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
