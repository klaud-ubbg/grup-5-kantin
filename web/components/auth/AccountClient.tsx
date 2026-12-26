'use client';

import {
  AlertTriangle,
  ArrowRight,
  ChefHat,
  Clock3,
  Inbox,
  Loader2,
  LogOut,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Store,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ApiRequestError, fetchMyOrders } from '@/lib/api';
import { formatDateTime, formatRupiah, initialsOf } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import { ORDER_TYPE_LABEL, STATUS_SHORT } from '@/lib/status';
import type { Order } from '@/lib/types';
import { Footer } from '../Footer';
import { LogoMark } from '../Logo';
import { Navbar } from '../Navbar';
import { DishImage } from '../DishImage';
import { useAuth } from './AuthProvider';

export function AccountClient() {
  const { t } = useLanguage();
  const router = useRouter();
  const { user, token, loading, logout, mode } = useAuth();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace('/login?next=/akun');
  }, [loading, user, router]);

  const loadOrders = useCallback(
    async (silent: boolean) => {
      if (!token) return;
      if (!silent) setRefreshing(true);
      try {
        const list = await fetchMyOrders(token);
        setOrders(list);
        setOrdersError(null);
      } catch (err) {
        if (err instanceof ApiRequestError && err.status === 401) {
          setOrdersError(t('Your session expired. Please sign in again.'));
          await logout();
          router.replace('/login?next=/akun');
          return;
        }
        setOrdersError((err as Error)?.message || t('We could not load your orders right now.'));
      } finally {
        setRefreshing(false);
      }
    },
    [token, logout, router, t]
  );

  useEffect(() => {
    if (!token || !user) return;
    void loadOrders(true);
  }, [token, user, loadOrders]);

  if (loading || !user || !token) {
    return (
      <div className="admin-splash">
        <LogoMark size={72} />
        <p>
          <Loader2 size={17} className="spin" aria-hidden="true" /> {t('Opening your account…')}
        </p>
      </div>
    );
  }

  const activeCount = (orders ?? []).filter(
    (order) => order.status === 'received' || order.status === 'preparing' || order.status === 'ready'
  ).length;
  const totalSpent = (orders ?? [])
    .filter((order) => order.status !== 'cancelled')
    .reduce((sum, order) => sum + order.total, 0);

  const signOut = async () => {
    await logout();
    router.push('/');
  };

  return (
    <div className="page page--account">
      <Navbar showLinks={false} />

      <main className="account-page">
        <div className="container">
          <div className="account-head">
            <div>
              <span className="eyebrow">{t('My account')}</span>
              <h1>{t('Hi, {name}.', { name: user.name.split(' ')[0] })}</h1>
              <p>{t('Your pickup codes, live orders and kitchen history — all in one place.')}</p>
            </div>
            <Link href="/#menu" className="btn btn--primary btn--lg">
              <ShoppingBag size={18} aria-hidden="true" /> {t('Order something')}
            </Link>
          </div>

          <div className="account-grid">
            <aside className="account-profile">
              <div className="account-profile__top">
                <span className="account-profile__avatar" aria-hidden="true">
                  {initialsOf(user.name)}
                </span>
                <div>
                  <strong>{user.name}</strong>
                  <span>{user.email}</span>
                </div>
              </div>

              <span className={`role-pill role-pill--${user.role}`}>
                {user.role !== 'customer' ? (
                  <ChefHat size={14} aria-hidden="true" />
                ) : (
                  <UserRound size={14} aria-hidden="true" />
                )}
                {t(user.role === 'admin' ? 'Administrator' : user.role === 'staff' ? 'Kitchen staff' : 'Customer')}
              </span>

              <dl className="account-stats">
                <div>
                  <dt>{orders ? orders.length : '—'}</dt>
                  <dd>{t('orders saved')}</dd>
                </div>
                <div>
                  <dt>{orders ? activeCount : '—'}</dt>
                  <dd>{t('in progress')}</dd>
                </div>
                <div>
                  <dt>{orders ? formatRupiah(totalSpent) : '—'}</dt>
                  <dd>{t('total ordered')}</dd>
                </div>
              </dl>

              <div className="account-profile__actions">
                {user.role !== 'customer' ? (
                  <Link href="/admin" className="btn btn--dark btn--block">
                    <ShieldCheck size={16} aria-hidden="true" /> {t('Open Kitchen Console')}
                  </Link>
                ) : null}
                <Link href="/" className="btn btn--ghost btn--block">
                  <Store size={16} aria-hidden="true" /> {t('Browse the storefront')}
                </Link>
                <button type="button" className="btn btn--ghost btn--block" onClick={() => void signOut()}>
                  <LogOut size={16} aria-hidden="true" /> {t('Sign out')}
                </button>
              </div>

              <p className="account-profile__note">
                {t('Orders placed while signed in as')} <strong>{user.email}</strong>{' '}
                {t('are linked to this account and listed on this page automatically.')}
                {mode === 'dev' && t(' Demo mode: accounts live in memory and reset when the API restarts.')}
              </p>
            </aside>

            <section className="account-orders" aria-label={t('My orders')}>
              <header className="account-orders__head">
                <div>
                  <h2>
                    <ReceiptText size={20} aria-hidden="true" /> {t('My orders')}
                  </h2>
                  <p>{t('Every order placed with this account, newest first.')}</p>
                </div>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => void loadOrders(false)}
                  disabled={refreshing}
                >
                  <RefreshCw size={15} className={refreshing ? 'spin' : ''} aria-hidden="true" /> {t('Refresh')}
                </button>
              </header>

              {ordersError && (
                <div className="admin-error" role="alert">
                  <AlertTriangle size={18} aria-hidden="true" />
                  <span>{ordersError}</span>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => void loadOrders(false)}>
                    {t('Retry')}
                  </button>
                </div>
              )}

              {orders === null && !ordersError && (
                <div className="account-orders__loading" aria-busy="true">
                  {Array.from({ length: 2 }).map((_, index) => (
                    <div key={index} className="account-order account-order--skeleton">
                      <div className="skeleton skeleton--line" style={{ height: 18, width: '35%' }} />
                      <div
                        className="skeleton skeleton--line"
                        style={{ height: 56, width: '100%', marginTop: 14, borderRadius: 12 }}
                      />
                      <div
                        className="skeleton skeleton--line"
                        style={{ height: 14, width: '50%', marginTop: 12 }}
                      />
                    </div>
                  ))}
                </div>
              )}

              {orders !== null && orders.length === 0 && (
                <div className="state-card account-empty">
                  <span className="state-card__icon">
                    <Inbox size={26} aria-hidden="true" />
                  </span>
                  <h3>{t('No orders with this account yet')}</h3>
                  <p>
                    {t(
                      'Orders placed while signed in appear here automatically, with their pickup codes ready to track.'
                    )}
                  </p>
                  <Link href="/#menu" className="btn btn--primary">
                    <ShoppingBag size={16} aria-hidden="true" /> {t("Browse today's menu")}
                  </Link>
                </div>
              )}

              {orders !== null && orders.length > 0 && (
                <div className="account-orders__list">
                  {orders.map((order) => (
                    <article key={order.id} className={`account-order is-${order.status}`}>
                      <header className="account-order__top">
                        <div className="account-order__id">
                          <span className="account-order__code">{order.orderCode}</span>
                          <span className="account-order__date">
                            <Clock3 size={13} aria-hidden="true" /> {formatDateTime(order.createdAt)} WIB ·{' '}
                            {t(ORDER_TYPE_LABEL[order.orderType])}
                          </span>
                        </div>
                        <span className={`status-badge is-${order.status}`}>{t(STATUS_SHORT[order.status])}</span>
                      </header>

                      <ul className="account-order__items">
                        {order.items.map((item) => (
                          <li key={item.id}>
                            <DishImage src={item.imageUrl} alt="" className="account-order__thumb" />
                            <div>
                              <strong>
                                {item.quantity}× {item.name}
                              </strong>
                              <span>{t('{price} each', { price: formatRupiah(item.unitPrice) })}</span>
                            </div>
                            <strong className="account-order__line-total">{formatRupiah(item.lineTotal)}</strong>
                          </li>
                        ))}
                      </ul>

                      <footer className="account-order__foot">
                        <span>
                          {t('Total')} · <strong>{formatRupiah(order.total)}</strong> · {t('pay at the counter')}
                        </span>
                        <Link href={`/track/${order.orderCode}`} className="btn btn--dark btn--sm">
                          {t('Track order')} <ArrowRight size={15} aria-hidden="true" />
                        </Link>
                      </footer>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
