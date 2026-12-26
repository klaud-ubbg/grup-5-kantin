'use client';

import {
  ArrowRight,
  BellRing,
  ChefHat,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ReceiptText,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ApiRequestError } from '@/lib/api';
import { useLanguage } from '@/lib/i18n';
import { destinationFor } from '@/lib/navigation';
import type { UserRole } from '@/lib/types';
import { AuthShell } from './AuthShell';
import { useAuth } from './AuthProvider';

interface RegisterClientProps {
  initialRole: UserRole;
  nextPath: string | null;
}

export function RegisterClient({ initialRole, nextPath }: RegisterClientProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const { user, loading, register, mode } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<UserRole>(initialRole);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [awaitingEmail, setAwaitingEmail] = useState(false);

  const points = [
    {
      icon: ReceiptText,
      title: t('Keep your order history'),
      text: t('Sign in when you order and every pickup code is saved to your account.'),
    },
    {
      icon: BellRing,
      title: t('Track without retyping codes'),
      text: t('Jump from My orders straight to the live ticket for any active order.'),
    },
    {
      icon: ShieldCheck,
      title: t('Staff register before signing in'),
      text: t('Kitchen staff create a staff account first, then open the Kitchen Console.'),
    },
  ];

  // Already signed in? No need to register twice.
  useEffect(() => {
    if (loading || !user || submitting || awaitingEmail) return;
    router.replace(destinationFor(user, nextPath));
  }, [loading, user, submitting, awaitingEmail, nextPath, router]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 2) {
      setError(t('Please enter your full name (at least 2 characters).'));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError(t('Please enter a valid email address.'));
      return;
    }
    if (password.length < 8) {
      setError(t('Password must be at least 8 characters.'));
      return;
    }
    if (password !== confirm) {
      setError(t('The two passwords do not match.'));
      return;
    }

    setSubmitting(true);
    try {
      const result = await register({ name: cleanName, email: cleanEmail, password, role });
      if (result.needsEmailConfirmation) {
        setAwaitingEmail(true);
        setSubmitting(false);
        return;
      }
      if (result.user) router.replace(destinationFor(result.user, nextPath));
      else setSubmitting(false);
    } catch (err) {
      if (err instanceof ApiRequestError) setError(err.message);
      else
        setError((err as Error)?.message || t('Something went wrong while creating your account. Please try again.'));
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow={t('Join Kantin Online')}
      title={
        <>
          {t('Create an account.')}
          <br />
          {t('Skip the queue every lunch.')}
        </>
      }
      lead={t(
        'Register once to keep your pickup codes, order history and favourite dishes together. Customers and kitchen staff both start here.'
      )}
      points={points}
      photoSrc="/menu/ayam-tangkap.png"
      photoAlt={t('Ayam Tangkap, a crisp Acehnese fried chicken dish with curry leaves')}
      photoLabel={t('Ayam Tangkap — a Kantin UBBG signature')}
    >
      {awaitingEmail ? (
        <div className="auth-card auth-card--confirm">
          <span className="auth-card__confirm-icon" aria-hidden="true">
            <Mail size={30} />
          </span>
          <span className="eyebrow">{t('One more step')}</span>
          <h2>{t('Check your inbox')}</h2>
          <p className="auth-card__sub">
            {t('We sent a confirmation link to')} <strong>{email.trim().toLowerCase()}</strong>.{' '}
            {t('Click it to activate your account, then come back and sign in.')}
          </p>
          <Link href="/login" className="btn btn--primary btn--lg btn--block">
            {t('Go to sign in')} <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <button
            type="button"
            className="btn btn--ghost btn--block"
            onClick={() => {
              setAwaitingEmail(false);
              setError(null);
            }}
          >
            {t('Use a different email')}
          </button>
        </div>
      ) : (
        <form className="auth-card" onSubmit={submit} noValidate>
          <span className="eyebrow">{t('New account')}</span>
          <h2>{t('Create your account')}</h2>
          <p className="auth-card__sub">
            {t('Pick the role that fits — customers order and track, staff run the kitchen.')}
          </p>

          <fieldset className="role-picker">
            <legend>{t("I'm registering as")}</legend>
            <div className="role-picker__options">
              <button
                type="button"
                role="radio"
                aria-checked={role === 'customer'}
                data-role="customer"
                className={`role-option ${role === 'customer' ? 'is-active' : ''}`}
                onClick={() => {
                  setRole('customer');
                  if (error) setError(null);
                }}
              >
                <span className="role-option__icon" aria-hidden="true">
                  <UserRound size={19} />
                </span>
                <span>
                  <strong>{t('Customer')}</strong>
                  <small>{t('Order, track & keep pickup codes')}</small>
                </span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={role === 'staff'}
                data-role="staff"
                className={`role-option ${role === 'staff' ? 'is-active' : ''}`}
                onClick={() => {
                  setRole('staff');
                  if (error) setError(null);
                }}
              >
                <span className="role-option__icon" aria-hidden="true">
                  <ChefHat size={19} />
                </span>
                <span>
                  <strong>{t('Kitchen staff')}</strong>
                  <small>{t('Manage orders & menu in the console')}</small>
                </span>
              </button>
            </div>
          </fieldset>

          {role === 'staff' && (
            <div className="auth-callout auth-callout--staff">
              <span className="auth-callout__icon" aria-hidden="true">
                <ChefHat size={17} />
              </span>
              <p>
                <strong>{t('Staff accounts must be registered before first sign-in.')}</strong>{' '}
                {t('In production, an admin also adds your email to the')} <code>STAFF_EMAILS</code>{' '}
                {t('allow-list before the Kitchen Console unlocks')}
                {mode === 'dev' ? t(' — in demo mode staff access is granted right away.') : '.'}
              </p>
            </div>
          )}

          <label className="login-field">
            <span>{t('Full name')}</span>
            <div className="input-wrap">
              <UserRound size={17} aria-hidden="true" />
              <input
                type="text"
                name="name"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  if (error) setError(null);
                }}
                placeholder={t('e.g. Nadia Rahma')}
                autoComplete="name"
                maxLength={60}
                required
              />
            </div>
          </label>

          <label className="login-field">
            <span>{t('Email address')}</span>
            <div className="input-wrap">
              <Mail size={17} aria-hidden="true" />
              <input
                type="email"
                name="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (error) setError(null);
                }}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </div>
          </label>

          <div className="auth-form__row">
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
                    if (error) setError(null);
                  }}
                  placeholder={t('Min. 8 characters')}
                  autoComplete="new-password"
                  minLength={8}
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

            <label className="login-field">
              <span>{t('Confirm password')}</span>
              <div className="input-wrap">
                <Lock size={17} aria-hidden="true" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="confirmPassword"
                  value={confirm}
                  onChange={(event) => {
                    setConfirm(event.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={t('Repeat password')}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </div>
            </label>
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={submitting || loading}>
            {submitting ? (
              <>
                <Loader2 size={18} className="spin" aria-hidden="true" /> {t('Creating your account…')}
              </>
            ) : (
              <>
                {role === 'staff' ? t('Create staff account & open console') : t('Create account')}{' '}
                <ArrowRight size={18} aria-hidden="true" />
              </>
            )}
          </button>

          <p className="auth-card__hint">
            {t('Already registered?')} <Link href="/login">{t('Sign in instead')}</Link>
          </p>

          {mode === 'dev' && (
            <p className="auth-card__mode">
              {t("Demo mode: accounts are stored in the API's memory and reset when the server restarts.")}
            </p>
          )}
        </form>
      )}
    </AuthShell>
  );
}
