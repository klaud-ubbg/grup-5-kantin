'use client';

import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChefHat,
  ClipboardList,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
  Store,
  UserRound,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiRequestError, fetchAdminOrders } from '@/lib/api';
import { formatClock, initialsOf } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import type { AuthUser, LoginPayload, UserRole } from '@/lib/types';
import { useAuth } from '../auth/AuthProvider';
import { LanguageToggle } from '../LanguageToggle';
import { Logo, LogoMark } from '../Logo';
import { MenuTab } from './MenuTab';
import { OrdersTab } from './OrdersTab';
import { SystemTab } from './SystemTab';

type TabKey = 'orders' | 'menu' | 'system';

export interface AdminToast {
  id: number;
  tone: 'success' | 'error' | 'info';
  message: string;
}

export type Notify = (message: string, tone?: AdminToast['tone']) => void;

const TABS: Array<{ key: TabKey; label: string; icon: typeof ClipboardList }> = [
  { key: 'orders', label: 'Orders', icon: ClipboardList },
  { key: 'menu', label: 'Menu', icon: UtensilsCrossed },
  { key: 'system', label: 'System', icon: Activity },
];

const ROLE_LABEL: Record<UserRole, string> = {
  customer: 'Customer',
  staff: 'Kitchen staff',
  admin: 'Administrator',
};

export function AdminClient() {
  const { t } = useLanguage();
  const { mode, user, token, loading, login, logout } = useAuth();
  const [tab, setTab] = useState<TabKey>('orders');
  const [activeCount, setActiveCount] = useState<number | null>(null);
  const [toast, setToast] = useState<AdminToast | null>(null);
  const [clock, setClock] = useState('');
  const [screenNotice, setScreenNotice] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const notify = useCallback<Notify>((message, tone = 'info') => {
    setToast({ id: Date.now(), tone, message });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  useEffect(() => {
    const update = () => setClock(formatClock(new Date().toISOString()));
    update();
    const timer = window.setInterval(update, 20_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const handleUnauthorized = useCallback(() => {
    setScreenNotice(t('Your staff session expired. Please sign in again.'));
    void logout();
  }, [logout, t]);

  // Keep the Orders tab badge fresh while the console is open.
  useEffect(() => {
    if (loading || !token || (user?.role !== 'staff' && user?.role !== 'admin')) return;
    let cancelled = false;
    const load = () => {
      fetchAdminOrders(token, 'active')
        .then((orders) => {
          if (!cancelled) setActiveCount(orders.length);
        })
        .catch(() => undefined);
    };
    load();
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'hidden') load();
    }, 12_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [loading, token, user?.role, tab]);

  const signOut = async () => {
    setActiveCount(null);
    await logout();
  };

  if (loading) {
    return (
      <div className="admin-splash">
        <LogoMark size={72} />
        <p>
          <Loader2 size={17} className="spin" aria-hidden="true" /> {t('Opening the Kitchen Console…')}
        </p>
      </div>
    );
  }

  if (!user || !token) {
    return (
      <LoginScreen
        notice={screenNotice}
        onLogin={async (input) => {
          setScreenNotice(null);
          return login(input);
        }}
      />
    );
  }

  if (user.role !== 'staff' && user.role !== 'admin') {
    return <RedirectHome />;
  }

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div className="admin-topbar__inner">
          <Logo />

          <nav className="admin-tabs" aria-label={t('Kitchen Console sections')}>
            {TABS.filter(({ key }) => key !== 'system' || user.role === 'admin').map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                className={`admin-tab ${tab === key ? 'is-active' : ''}`}
                onClick={() => setTab(key)}
                aria-current={tab === key ? 'page' : undefined}
              >
                <Icon size={17} aria-hidden="true" />
                <span>{t(label)}</span>
                {key === 'orders' && activeCount !== null && activeCount > 0 && (
                  <span className="admin-tab__badge">{activeCount}</span>
                )}
              </button>
            ))}
          </nav>

          <div className="admin-topbar__right">
            <span className="admin-clock">{clock} WIB</span>
            <span
              className="staff-chip"
              title={t('Signed in as {email} · {role}', { email: user.email, role: t(ROLE_LABEL[user.role]) })}
            >
              <span className="staff-chip__avatar">{initialsOf(user.name)}</span>
              <span className="staff-chip__text">
                <span className="staff-chip__email">{user.email}</span>
                <span className="staff-chip__role">
                  {t(ROLE_LABEL[user.role])}
                  {mode === 'dev' && <em>demo</em>}
                </span>
              </span>
            </span>
            <LanguageToggle />
            <Link href="/" className="btn btn--ghost btn--sm admin-exit" title={t('Open the storefront')}>
              <Store size={15} aria-hidden="true" /> <span>{t('Storefront')}</span>
            </Link>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => void signOut()}>
              <LogOut size={15} aria-hidden="true" /> <span>{t('Sign out')}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="admin-main">
        <div className="container">
          {token && tab === 'orders' && (
            <OrdersTab
              token={token}
              notify={notify}
              onUnauthorized={handleUnauthorized}
              onCountChange={setActiveCount}
            />
          )}
          {token && tab === 'menu' && (
            <MenuTab isAdmin={user.role === 'admin'} token={token} notify={notify} onUnauthorized={handleUnauthorized} />
          )}
          {token && tab === 'system' && user.role === 'admin' && (
            <SystemTab token={token} notify={notify} onUnauthorized={handleUnauthorized} />
          )}
        </div>
      </main>

      {toast && (
        <div key={toast.id} className={`admin-toast is-${toast.tone}`} role="status">
          <span className="admin-toast__icon" aria-hidden="true">
            {toast.tone === 'success' ? (
              <CheckCircle2 size={18} />
            ) : toast.tone === 'error' ? (
              <AlertTriangle size={18} />
            ) : (
              <Info size={18} />
            )}
          </span>
          <p>{toast.message}</p>
          <button type="button" onClick={() => setToast(null)} aria-label={t('Dismiss notification')}>
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------- login ---
function LoginBrandPanel() {
  const { t } = useLanguage();
  return (
    <aside className="admin-login__brand">
      <Link href="/" className="admin-login__logo" aria-label={t('Kantin Online home')}>
        <LogoMark size={44} />
        <span>
          Kantin<span>Online</span>
          <small>{t('Kitchen Console')}</small>
        </span>
      </Link>

      <div className="admin-login__pitch">
        <span className="eyebrow eyebrow--light">{t('Staff area')}</span>
        <h1>
          {t('Run the kitchen')}
          <br />
          <span>{t('without the chaos.')}</span>
        </h1>
        <p>
          {t(
            'One board for every order — from the second a student taps “Place order” until their meal leaves the counter.'
          )}
        </p>

        <ul className="admin-login__features">
          <li>
            <span className="admin-login__feature-icon">
              <ClipboardList size={18} aria-hidden="true" />
            </span>
            <div>
              <strong>{t('Live order board')}</strong>
              <span>{t('Received → Preparing → Ready, updated in real time.')}</span>
            </div>
          </li>
          <li>
            <span className="admin-login__feature-icon">
              <ChefHat size={18} aria-hidden="true" />
            </span>
            <div>
              <strong>{t('Menu, photos & sold-out control')}</strong>
              <span>{t('Upload a PNG for any new dish and toggle availability in a tap.')}</span>
            </div>
          </li>
          <li>
            <span className="admin-login__feature-icon">
              <Activity size={18} aria-hidden="true" />
            </span>
            <div>
              <strong>{t('Service health & CSV reports')}</strong>
              <span>{t('See the API, Redis queue and worker at a glance.')}</span>
            </div>
          </li>
        </ul>
      </div>

      <p className="admin-login__brand-foot">
        {t('Group 5 · Cloud Computing final project ·')} <span>g5.cloud-projects.web.id</span>
      </p>
    </aside>
  );
}

function LoginScreen({
  notice,
  onLogin,
}: {
  notice: string | null;
  onLogin: (input: LoginPayload) => Promise<AuthUser>;
}) {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setLocalError(null);
    if (!email.trim() || !password) {
      setLocalError(t('Please enter your staff email and password.'));
      return;
    }
    setSubmitting(true);
    try {
      await onLogin({ email: email.trim(), password });
    } catch (err) {
      if (err instanceof ApiRequestError) setLocalError(err.message);
      else
        setLocalError(
          (err as Error)?.message || t('We could not reach the sign-in service. Please check your connection and try again.')
        );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-login">
      <LoginBrandPanel />

      <section className="admin-login__panel">
        <div className="admin-login__tools">
          <LanguageToggle />
        </div>
        <form className="login-card" onSubmit={submit} noValidate>
          <span className="login-card__icon">
            <ShieldCheck size={26} aria-hidden="true" />
          </span>
          <h2>{t('Staff sign in')}</h2>
          <p className="login-card__sub">
            {t('The Kitchen Console is for registered kitchen staff.')} <strong>{t('Register first')}</strong>
            {t(', then sign in with the same email and password.')}
          </p>

          {notice && !localError && (
            <p className="login-card__notice" role="status">
              <Info size={15} aria-hidden="true" /> {notice}
            </p>
          )}

          <label className="login-field">
            <span>{t('Staff email')}</span>
            <div className="input-wrap">
              <Mail size={17} aria-hidden="true" />
              <input
                type="email"
                name="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (localError) setLocalError(null);
                }}
                placeholder="staff@kantinubbg.id"
                autoComplete="username"
                required
              />
            </div>
          </label>

          <label className="login-field">
            <span>{t('Password')}</span>
            <div className="input-wrap">
              <Lock size={17} aria-hidden="true" />
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (localError) setLocalError(null);
                }}
                placeholder="••••••••"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="login-field__eye"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? t('Hide password') : t('Show password')}
              >
                {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
              </button>
            </div>
          </label>

          {localError && (
            <p className="form-error" role="alert">
              {localError}
            </p>
          )}

          <button type="submit" className="btn btn--primary btn--lg btn--block login-card__submit" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 size={18} className="spin" aria-hidden="true" /> {t('Signing in…')}
              </>
            ) : (
              <>
                {t('Open Kitchen Console')} <ArrowRight size={18} aria-hidden="true" />
              </>
            )}
          </button>

          <div className="login-card__divider">
            <span>{t('New kitchen staff?')}</span>
          </div>

          <Link href="/register?role=staff&next=/admin" className="btn btn--dark btn--lg btn--block">
            <UserRound size={17} aria-hidden="true" /> {t('Register a staff account first')}
          </Link>
          <p className="login-card__hint">
            {t('Staff accounts must be created on the')} <Link href="/register?role=staff&next=/admin">{t('Create account')}</Link>{' '}
            {t('page with the Staff role. In production, an admin also adds your email to')} <code>STAFF_EMAILS</code>.
          </p>

          <p className="login-card__hint login-card__hint--split">
            <Link href="/login">{t('Customer sign in')}</Link>
            <span aria-hidden="true">·</span>
            <Link href="/">{t('Back to storefront')}</Link>
            <span aria-hidden="true">·</span>
            <Link href="/track">{t('Track an order')}</Link>
          </p>
        </form>

        <p className="admin-login__foot">
          {t('Protected by Supabase Auth in production · verified on every API request')}
        </p>
      </section>
    </div>
  );
}

// ------------------------------------------------------- not staff ---
/** Customers never see the staff console: send them back to the storefront. */
function RedirectHome() {
  useEffect(() => {
    window.location.replace('/');
  }, []);
  return null;
}
