'use client';

import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ChefHat,
  ChevronRight,
  ClipboardList,
  Flame,
  History,
  Inbox,
  MessageSquareText,
  ReceiptText,
  RefreshCw,
  Timer,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ApiRequestError,
  fetchAdminOrders,
  fetchAdminSummary,
  updateOrderStatus,
} from '@/lib/api';
import { formatDuration, formatRupiah, formatClock, initialsOf, timeAgo } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import { ORDER_TYPE_LABEL, STATUS_SHORT } from '@/lib/status';
import type { AdminSummary, Order, OrderStatus } from '@/lib/types';
import { DishImage } from '../DishImage';
import type { Notify } from './AdminClient';

interface OrdersTabProps {
  token: string;
  notify: Notify;
  onUnauthorized: () => void;
  onCountChange: (count: number) => void;
}

type ColumnKey = 'received' | 'preparing' | 'ready';
type ActionStatus = 'preparing' | 'ready' | 'completed' | 'cancelled';

interface ColumnConfig {
  key: ColumnKey;
  title: string;
  hint: string;
  icon: typeof ChefHat;
  accent: string;
  primaryLabel: string;
  primaryNext: ActionStatus;
  primaryIcon: typeof ChefHat;
}

const COLUMNS: ColumnConfig[] = [
  {
    key: 'received',
    title: 'New orders',
    hint: 'Waiting for the kitchen',
    icon: ReceiptText,
    accent: 'amber',
    primaryLabel: 'Start preparing',
    primaryNext: 'preparing',
    primaryIcon: ChefHat,
  },
  {
    key: 'preparing',
    title: 'Preparing',
    hint: 'On the stove or grill',
    icon: ChefHat,
    accent: 'orange',
    primaryLabel: 'Mark as ready',
    primaryNext: 'ready',
    primaryIcon: BellRing,
  },
  {
    key: 'ready',
    title: 'Ready for pickup',
    hint: 'Waiting at the counter',
    icon: BellRing,
    accent: 'green',
    primaryLabel: 'Complete pickup',
    primaryNext: 'completed',
    primaryIcon: CheckCircle2,
  },
];

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiRequestError) return error.message;
  return (error as Error)?.message || fallback;
}

export function OrdersTab({ token, notify, onUnauthorized, onCountChange }: OrdersTabProps) {
  const { t, lang } = useLanguage();
  const [orders, setOrders] = useState<Order[]>([]);
  const [history, setHistory] = useState<Order[]>([]);
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [historyLimit, setHistoryLimit] = useState(10);

  const refresh = useCallback(
    async (silent: boolean) => {
      if (!silent) setRefreshing(true);
      try {
        const [activeOrders, historyOrders, nextSummary] = await Promise.all([
          fetchAdminOrders(token, 'active'),
          fetchAdminOrders(token, 'history'),
          fetchAdminSummary(token),
        ]);
        setOrders(activeOrders);
        setHistory(historyOrders);
        setSummary(nextSummary);
        setLastSync(new Date());
        setError(null);
        onCountChange(activeOrders.length);
      } catch (err) {
        if (err instanceof ApiRequestError && err.status === 401) {
          onUnauthorized();
          return;
        }
        setError(errorMessage(err, t('Something went wrong. Please try again.')));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, onUnauthorized, onCountChange, t]
  );

  useEffect(() => {
    void refresh(true);
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'hidden') void refresh(true);
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 20_000);
    return () => window.clearInterval(timer);
  }, []);

  const successMessage = (status: ActionStatus, order: Order): string => {
    if (status === 'preparing') return t('{code} is now being prepared.', { code: order.orderCode });
    if (status === 'ready') return t("{code} is ready — the student's tracking page updates live.", { code: order.orderCode });
    if (status === 'completed') return t('{code} picked up. Nice work!', { code: order.orderCode });
    return t('{code} cancelled.', { code: order.orderCode });
  };

  const act = async (order: Order, status: ActionStatus) => {
    if (busyCode) return;
    if (
      status === 'cancelled' &&
      !window.confirm(
        t('Cancel order {code} for {name}? This cannot be undone.', {
          code: order.orderCode,
          name: order.customerName,
        })
      )
    ) {
      return;
    }
    setBusyCode(order.orderCode);
    try {
      await updateOrderStatus(token, order.orderCode, status);
      notify(successMessage(status, order), status === 'cancelled' ? 'info' : 'success');
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 401) {
        onUnauthorized();
        return;
      }
      notify(errorMessage(err, t('Something went wrong. Please try again.')), 'error');
    } finally {
      setBusyCode(null);
      await refresh(true);
    }
  };

  const byStatus = useMemo(() => {
    const map: Record<ColumnKey, Order[]> = { received: [], preparing: [], ready: [] };
    for (const order of orders) {
      if (order.status === 'received' || order.status === 'preparing' || order.status === 'ready')
        map[order.status].push(order);
    }
    for (const key of Object.keys(map) as ColumnKey[]) {
      map[key].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    }
    return map;
  }, [orders]);

  const stats = [
    {
      label: t('Orders today'),
      value: summary ? String(summary.totalOrders) : '—',
      hint: summary
        ? t('{completed} completed · {active} active', {
            completed: summary.completedOrders,
            active: summary.activeOrders,
          })
        : t('Loading…'),
      icon: ClipboardList,
      tone: 'orange',
    },
    {
      label: t('Revenue today'),
      value: summary ? formatRupiah(summary.revenue) : '—',
      hint: t('Cash or QRIS at the counter'),
      icon: Wallet,
      tone: 'green',
    },
    {
      label: t('In the kitchen'),
      value: summary ? String(summary.activeOrders) : '—',
      hint: t('Tickets not finished yet'),
      icon: Flame,
      tone: 'amber',
    },
    {
      label: t('Avg. time to ready'),
      value: summary ? formatDuration(summary.avgPrepSeconds) : '—',
      hint: t('From order placed to ready'),
      icon: Timer,
      tone: 'blue',
    },
    {
      label: t('Cancelled today'),
      value: summary ? String(summary.cancelledOrders) : '—',
      hint: t('Does not count towards revenue'),
      icon: XCircle,
      tone: 'red',
    },
  ];

  if (loading && !summary) {
    return (
      <div className="orders-skeleton" aria-busy="true" aria-label={t('Loading the order board')}>
        <div className="skeleton skeleton--line" style={{ height: 34, width: 260 }} />
        <div className="admin-stats">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="stat-card">
              <div className="skeleton skeleton--line" style={{ width: '45%' }} />
              <div className="skeleton skeleton--line" style={{ height: 28, width: '65%', marginTop: 12 }} />
              <div className="skeleton skeleton--line" style={{ width: '80%' }} />
            </div>
          ))}
        </div>
        <div className="board">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="board-col">
              <div className="skeleton skeleton--line" style={{ height: 24, width: '60%' }} />
              <div
                className="skeleton skeleton--line"
                style={{ height: 170, width: '100%', borderRadius: 20, marginTop: 14 }}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="orders-tab">
      <div className="admin-page-head">
        <div>
          <span className="eyebrow">{t('Kitchen Console')}</span>
          <h1>{t('Order board')}</h1>
          <p>
            {t(
              'Every live ticket for today. Move orders through Received → Preparing → Ready as the kitchen works.'
            )}
          </p>
        </div>
        <div className="admin-page-head__actions">
          <span className="sync-pill" title={t('The board refreshes itself automatically')}>
            <span className="sync-pill__dot" />
            {lastSync
              ? t('Synced {time} WIB · auto-refresh 10s', { time: formatClock(lastSync.toISOString()) })
              : t('Auto-refresh 10s')}
          </span>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => void refresh(false)}
            disabled={refreshing}
          >
            <RefreshCw size={15} className={refreshing ? 'spin' : ''} aria-hidden="true" /> {t('Refresh')}
          </button>
        </div>
      </div>

      {error && (
        <div className="admin-error" role="alert">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{error}</span>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => void refresh(false)}>
            {t('Retry')}
          </button>
        </div>
      )}

      <div className="admin-stats">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className={`stat-card stat-card--${stat.tone}`}>
              <div className="stat-card__top">
                <span className="stat-card__label">{stat.label}</span>
                <span className="stat-card__icon">
                  <Icon size={18} aria-hidden="true" />
                </span>
              </div>
              <strong className="stat-card__value">{stat.value}</strong>
              <span className="stat-card__hint">{stat.hint}</span>
            </div>
          );
        })}
      </div>

      <div className="board">
        {COLUMNS.map((column) => {
          const list = byStatus[column.key];
          const PrimaryIcon = column.primaryIcon;
          const ColumnIcon = column.icon;
          return (
            <section key={column.key} className={`board-col board-col--${column.accent}`} aria-label={t(column.title)}>
              <header className="board-col__head">
                <span className="board-col__icon" aria-hidden="true">
                  <ColumnIcon size={18} />
                </span>
                <div className="board-col__title">
                  <h2>{t(column.title)}</h2>
                  <span>{t(column.hint)}</span>
                </div>
                <span className="board-col__count">{list.length}</span>
              </header>

              <div className="board-col__list">
                {list.length === 0 && (
                  <div className="board-empty">
                    <Inbox size={22} aria-hidden="true" />
                    <strong>{t('Nothing here right now')}</strong>
                    <span>{t('New tickets appear automatically.')}</span>
                  </div>
                )}

                {list.map((order) => {
                  const busy = busyCode === order.orderCode;
                  return (
                    <article key={order.id} className={`order-card ${order.isFlagged ? 'is-flagged' : ''}`}>
                      <header className="order-card__top">
                        <div className="order-card__id">
                          <span className="order-card__code">{order.orderCode}</span>
                          <span className="order-card__time">{timeAgo(order.createdAt, nowMs, lang)}</span>
                        </div>
                        <span className="order-card__total">{formatRupiah(order.total)}</span>
                      </header>

                      <div className="order-card__customer">
                        <span className="avatar avatar--sm">{initialsOf(order.customerName)}</span>
                        <strong>{order.customerName}</strong>
                        <span className={`type-pill type-pill--${order.orderType}`}>
                          {t(ORDER_TYPE_LABEL[order.orderType])}
                        </span>
                      </div>

                      <ul className="order-card__items">
                        {order.items.map((item) => (
                          <li key={item.id}>
                            <DishImage src={item.imageUrl} alt="" className="order-card__thumb" />
                            <span className="order-card__qty">{item.quantity}×</span>
                            <span className="order-card__item-name">{item.name}</span>
                            <small>{formatRupiah(item.lineTotal)}</small>
                          </li>
                        ))}
                      </ul>

                      {order.note && (
                        <p className="order-card__note">
                          <MessageSquareText size={13} aria-hidden="true" /> {order.note}
                        </p>
                      )}

                      <div className="order-card__meta">
                        {order.etaMinutes ? (
                          <span className="eta-chip">
                            <Timer size={13} aria-hidden="true" /> {t('ETA {minutes} min', { minutes: order.etaMinutes })}
                            {order.estimatedReadyAt
                              ? ` · ${formatClock(order.estimatedReadyAt)}`
                              : ''}
                          </span>
                        ) : (
                          <span className="eta-chip eta-chip--waiting">{t('Waiting for worker…')}</span>
                        )}
                        {order.status === 'received' && order.aheadCount > 0 && (
                          <span className="eta-chip">
                            {t('{count} orders ahead', { count: order.aheadCount })}
                          </span>
                        )}
                        {order.isFlagged && (
                          <span className="flag-chip">
                            <AlertTriangle size={12} aria-hidden="true" /> {t('Needs attention')}
                          </span>
                        )}
                      </div>

                      <footer className="order-card__actions">
                        <button
                          type="button"
                          className={`btn btn--sm order-card__primary order-card__primary--${column.accent}`}
                          onClick={() => void act(order, column.primaryNext)}
                          disabled={busy}
                        >
                          {busy ? (
                            <RefreshCw size={15} className="spin" aria-hidden="true" />
                          ) : (
                            <PrimaryIcon size={15} aria-hidden="true" />
                          )}
                          {t(column.primaryLabel)}
                          {!busy && <ChevronRight size={15} aria-hidden="true" />}
                        </button>
                        <button
                          type="button"
                          className="btn btn--sm order-card__cancel"
                          onClick={() => void act(order, 'cancelled')}
                          disabled={busy}
                          title={t('Cancel order {code}', { code: order.orderCode })}
                          aria-label={t('Cancel order {code}', { code: order.orderCode })}
                        >
                          <XCircle size={15} aria-hidden="true" />
                          {t('Cancel')}
                        </button>
                      </footer>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <section className="history-panel">
        <header className="history-panel__head">
          <div>
            <h2>
              <History size={19} aria-hidden="true" /> {t('Recent history')}
            </h2>
            <p>{t('Completed and cancelled orders from today & earlier.')}</p>
          </div>
          <span className="history-panel__count">
            {t('{count} orders', { count: history.length })}
          </span>
        </header>

        {history.length === 0 ? (
          <div className="board-empty board-empty--wide">
            <Inbox size={22} aria-hidden="true" />
            <strong>{t('No finished orders yet')}</strong>
            <span>{t('Completed and cancelled tickets will be listed here.')}</span>
          </div>
        ) : (
          <>
            <div className="history-table-wrap">
              <table className="history-table">
                <thead>
                  <tr>
                    <th>{t('Order')}</th>
                    <th>{t('Customer')}</th>
                    <th>{t('Items')}</th>
                    <th>{t('Total')}</th>
                    <th>{t('Status')}</th>
                    <th>{t('Finished')}</th>
                  </tr>
                </thead>
                <tbody>
                  {history.slice(0, historyLimit).map((order) => {
                    const quantity = order.items.reduce((sum, item) => sum + item.quantity, 0);
                    const first = order.items[0];
                    const finishedAt = order.completedAt ?? order.cancelledAt ?? order.updatedAt;
                    return (
                      <tr key={order.id}>
                        <td data-label={t('Order')}>
                          <span className="order-card__code">{order.orderCode}</span>
                        </td>
                        <td data-label={t('Customer')}>{order.customerName}</td>
                        <td data-label={t('Items')}>
                          {t('{count} items', { count: quantity })}
                          {first ? ` · ${first.name}${order.items.length > 1 ? ` +${order.items.length - 1}` : ''}` : ''}
                        </td>
                        <td data-label={t('Total')} className="history-table__total">
                          {formatRupiah(order.total)}
                        </td>
                        <td data-label={t('Status')}>
                          <span className={`status-badge is-${order.status}`}>{t(STATUS_SHORT[order.status])}</span>
                        </td>
                        <td data-label={t('Finished')}>{formatClock(finishedAt)} WIB</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {history.length > historyLimit && (
              <div className="history-panel__more">
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => setHistoryLimit((limit) => limit + 10)}
                >
                  {t('Show more orders ({count} remaining)', { count: history.length - historyLimit })}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

export type { OrderStatus };
