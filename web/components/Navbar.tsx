'use client';

import { ChefHat, LogIn, Radar, ShoppingBag } from 'lucide-react';
import Link from 'next/link';
import { initialsOf } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import type { PublicStatus } from '@/lib/types';
import { useAuth } from './auth/AuthProvider';
import { LanguageToggle } from './LanguageToggle';
import { Logo } from './Logo';

interface NavbarProps {
  status?: PublicStatus | null;
  cartCount?: number;
  onCartOpen?: () => void;
  showLinks?: boolean;
}

export function Navbar({ status, cartCount = 0, onCartOpen, showLinks = true }: NavbarProps) {
  const { user, loading } = useAuth();
  const { t } = useLanguage();
  const online = Boolean(status?.ok);
  const workerOnline = Boolean(status?.workerOnline);
  const pillLabel = online ? (workerOnline ? t('Kitchen live') : t('Kitchen open')) : t('Connecting…');

  return (
    <header className="navbar">
      <div className="container navbar__inner">
        <Logo />

        {showLinks && (
          <nav className="navbar__links" aria-label={t('Primary')}>
            <a href="/#menu">{t('Menu')}</a>
            <a href="/#how">{t('How it works')}</a>
            <Link href="/track">{t('Track order')}</Link>
          </nav>
        )}

        <div className="navbar__actions">
          {status !== undefined && (
            <span
              className={`kitchen-pill ${online ? (workerOnline ? 'is-live' : 'is-open') : 'is-waiting'}`}
              title={t('Orders are processed by the kitchen worker in real time')}
            >
              <span className="kitchen-pill__dot" />
              <span className="kitchen-pill__text">{pillLabel}</span>
              {online && typeof status?.activeOrders === 'number' && (
                <span className="kitchen-pill__count">{t('{count} cooking', { count: status.activeOrders })}</span>
              )}
            </span>
          )}

          {user?.role !== 'customer' && (
<Link href="/admin" className="nav-icon-link" title={t('Staff kitchen console')}>
            <ChefHat size={17} aria-hidden="true" />
            <span>{t('Kitchen')}</span>
          </Link>
)}

          {!loading &&
            (user ? (
              <Link
                href={user.role !== 'customer' ? '/admin' : '/akun'}
                className="account-chip"
                title={t('Signed in as {email}', { email: user.email })}
              >
                <span className="account-chip__avatar">{initialsOf(user.name)}</span>
                <span className="account-chip__name">{user.name.split(' ')[0]}</span>
              </Link>
            ) : (
              <div className="nav-auth">
                <Link href="/login" className="nav-auth__link">
                  <LogIn size={15} aria-hidden="true" /> <span className="nav-auth__label">{t('Sign in')}</span>
                </Link>
                <Link href="/register" className="btn btn--primary btn--sm">
                  {t('Join')}
                </Link>
              </div>
            ))}

          <LanguageToggle />

          {onCartOpen && (
            <button
              type="button"
              className="cart-btn"
              onClick={onCartOpen}
              aria-label={t('Open cart, {count} items', { count: cartCount })}
            >
              <ShoppingBag size={17} aria-hidden="true" />
              <span className="cart-btn__label">{t('Cart')}</span>
              {cartCount > 0 && <span className="cart-btn__badge">{cartCount}</span>}
            </button>
          )}

          {!showLinks && (
            <Link href="/track" className="nav-icon-link" aria-label={t('Track an order')}>
              <Radar size={16} aria-hidden="true" />
              <span>{t('Track')}</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
