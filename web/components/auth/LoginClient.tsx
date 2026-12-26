'use client';

import { ArrowRight, BellRing, Eye, EyeOff, KeyRound, Loader2, Lock, Mail, ReceiptText, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ApiRequestError } from '@/lib/api';
import { useLanguage } from '@/lib/i18n';
import { destinationFor } from '@/lib/navigation';
import type { AuthUser } from '@/lib/types';
import { AuthShell } from './AuthShell';
import { useAuth } from './AuthProvider';

export function LoginClient({ nextPath }: { nextPath: string | null }) {
  const { t } = useLanguage();
  const router = useRouter();
  const { user, loading, login, mode } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const points = [
    {
      icon: ReceiptText,
      title: t('Every pickup code in one place'),
      text: t('Orders placed while signed in are saved to your account automatically.'),
    },
    {
      icon: BellRing,
      title: t('Reorder your favourites faster'),
      text: t('Your name and order history are ready the next time you are hungry.'),
    },
    {
      icon: ShieldCheck,
      title: t('One sign-in for customers & staff'),
      text: t('Kitchen staff use the same login, then open the Kitchen Console.'),
    },
  ];

  // Already signed in? Go straight to the account / console.
  useEffect(() => {
    if (loading || !user || submitting) return;
    router.replace(destinationFor(user, nextPath));
  }, [loading, user, submitting, nextPath, router]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError(t('Please enter a valid email address.'));
      return;
    }
    if (!password) {
      setError(t('Please enter your password.'));
      return;
    }
    setSubmitting(true);
    try {
      const signedIn: AuthUser = await login({ email: cleanEmail, password });
      router.replace(destinationFor(signedIn, nextPath));
    } catch (err) {
      if (err instanceof ApiRequestError) setError(err.message);
      else setError((err as Error)?.message || t('Something went wrong while signing in. Please try again.'));
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow={t('Welcome back')}
      title={
        <>
          {t('Sign in and pick up')}
          <br />
          {t('where you left off.')}
        </>
      }
      lead={t(
        'Save your orders to your account, keep every pickup code together, and check out faster the next time you order from the campus kitchen.'
      )}
      points={points}
      photoSrc="/menu/nasi-kuning-komplit.png"
      photoAlt={t('Nasi Kuning Komplit with fried chicken, egg and sambal')}
      photoLabel={t('Nasi Kuning Komplit — cooked fresh at Kantin UBBG')}
    >
      <form className="auth-card" onSubmit={submit} noValidate>
        <span className="eyebrow">{t('Customer & staff')}</span>
        <h2>{t('Sign in')}</h2>
        <p className="auth-card__sub">{t('Use the email and password you registered with.')}</p>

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

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={submitting || loading}>
          {submitting ? (
            <>
              <Loader2 size={18} className="spin" aria-hidden="true" /> {t('Signing in…')}
            </>
          ) : (
            <>
              {t('Sign in')} <ArrowRight size={18} aria-hidden="true" />
            </>
          )}
        </button>

        <div className="auth-divider">
          <span>{t('New to Kantin Online?')}</span>
        </div>

        <Link href="/register" className="btn btn--dark btn--lg btn--block">
          {t('Create an account')}
        </Link>

        <div className="auth-callout">
          <span className="auth-callout__icon" aria-hidden="true">
            <KeyRound size={17} />
          </span>
          <p>
            <strong>{t('Kitchen staff:')}</strong> {t('register a staff account first, then sign in')}{' '}
            <Link href="/admin">{t('on the Kitchen Console')}</Link>.
          </p>
        </div>

        <p className="auth-card__hint">
          {t('Just ordering once?')} <Link href="/">{t('Continue to the menu')}</Link>{' '}
          {t('— guest checkout is still open.')}
        </p>

        {mode === 'dev' && (
          <p className="auth-card__mode">
            {t("Demo mode: accounts are stored in the API's memory and reset when the server restarts.")}
          </p>
        )}
      </form>
    </AuthShell>
  );
}
