'use client';

import {
  ArrowLeft,
  BellRing,
  Check,
  CheckCircle2,
  ChefHat,
  Clock3,
  Copy,
  KeyRound,
  Link2,
  Loader2,
  MessageSquareText,
  ReceiptText,
  RefreshCw,
  SearchX,
  ShoppingBag,
  Timer,
  User,
  Utensils,
  WifiOff,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { API_URL, ApiRequestError, fetchOrder } from '@/lib/api';
import { formatClock, formatDateTime, formatRupiah, normalizeCodeClient } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import { ORDER_STEPS, ORDER_TYPE_LABEL, STATUS_SHORT, STATUS_SUB, STATUS_TITLE, stepIndex } from '@/lib/status';
import type { Order, OrderStatus } from '@/lib/types';
import { DishImage } from './DishImage';
import { Footer } from './Footer';
import { Navbar } from './Navbar';

type LoadState = 'loading' | 'ready' | 'not_found' | 'invalid' | 'error';
type Connection = 'connecting' | 'live' | 'polling';

const CONFETTI_COLORS = ['#1F5D42', '#C8451B', '#F0B24A', '#F7F1E4', '#6FA487'];
const CONFETTI_PIECES = Array.from({ length: 34 }, (_, index) => ({
  left: (index * 37 + 11) % 100,
  delay: ((index * 13) % 20) / 10,
  duration: 2.6 + ((index * 7) % 18) / 10,
  color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
  rotate: (index * 47) % 360,
  round: index % 3 === 0,
}));

const STEP_ICONS = [ReceiptText, ChefHat, BellRing];
const STATUS_ICONS = {
  received: ReceiptText,
  preparing: ChefHat,
  ready: BellRing,
  completed: CheckCircle2,
  cancelled: XCircle,
} as const;

const ACTOR_LABEL: Record<string, string> = {
  worker: 'Kitchen worker',
  kitchen: 'Kitchen',
  system: 'System',
};

export function TrackClient({ code: rawCode }: { code: string }) {
  const { t } = useLanguage();
  const code = useMemo(() => normalizeCodeClient(decodeURIComponent(rawCode)), [rawCode]);
  const [order, setOrder] = useState<Order | null>(null);
  const [loadState, setLoadState] = useState<LoadState>(code ? 'loading' : 'invalid');
  const [errorMessage, setErrorMessage] = useState('');
  const [connection, setConnection] = useState<Connection>('connecting');
  const [sseEnabled, setSseEnabled] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [celebrate, setCelebrate] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const previousStatus = useRef<OrderStatus | null>(null);
  const celebrateTimer = useRef<number | null>(null);

  const applyOrder = useCallback((next: Order) => {
    setOrder((current) => {
      const previous = previousStatus.current ?? current?.status ?? null;
      if (next.status === 'ready' && previous !== null && previous !== 'ready' && previous !== 'completed') {
        setCelebrate(true);
        if (celebrateTimer.current) window.clearTimeout(celebrateTimer.current);
        celebrateTimer.current = window.setTimeout(() => setCelebrate(false), 6500);
      }
      previousStatus.current = next.status;
      return next;
    });
    setLoadState('ready');
  }, []);

  const load = useCallback(
    async (signal?: AbortSignal, silent = false) => {
      if (!code) return;
      if (!silent) setLoadState('loading');
      try {
        const fresh = await fetchOrder(code, signal);
        if (signal?.aborted) return;
        applyOrder(fresh);
      } catch (error) {
        if ((error as Error).name === 'AbortError') return;
        if (error instanceof ApiRequestError && error.status === 404) {
          setLoadState('not_found');
          return;
        }
        if (!silent) {
          setErrorMessage((error as Error).message || '');
          setLoadState('error');
        }
      }
    },
    [applyOrder, code]
  );

  useEffect(() => {
    setOrder(null);
    setLoadState(code ? 'loading' : 'invalid');
    setSseEnabled(true);
    setConnection('connecting');
    previousStatus.current = null;
    if (!code) return;
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [code, load]);

  // Tick the clock so ETA countdowns stay fresh.
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    return () => {
      if (celebrateTimer.current) window.clearTimeout(celebrateTimer.current);
    };
  }, []);

  const terminal = order?.status === 'completed' || order?.status === 'cancelled';

  // Live updates through Server-Sent Events (Redis Pub/Sub behind the scenes).
  useEffect(() => {
    if (!code || loadState === 'not_found' || loadState === 'invalid' || terminal || !sseEnabled) return;
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
      setConnection('polling');
      setSseEnabled(false);
      return;
    }

    let source: EventSource | null = null;
    let closed = false;

    const fallbackTimer = window.setTimeout(() => {
      // If the stream has not connected after 7s, fall back to polling.
      if (!closed) {
        setConnection('polling');
        setSseEnabled(false);
        source?.close();
      }
    }, 7000);

    try {
      source = new EventSource(`${API_URL}/api/orders/${encodeURIComponent(code)}/stream`);
    } catch {
      window.clearTimeout(fallbackTimer);
      setConnection('polling');
      setSseEnabled(false);
      return;
    }

    const handleOrder = (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data) as Order;
        if (data && data.orderCode) {
          setConnection('live');
          applyOrder(data);
        }
      } catch {
        /* ignore malformed event */
      }
    };

    source.addEventListener('snapshot', handleOrder as EventListener);
    source.addEventListener('order', handleOrder as EventListener);
    source.addEventListener('open', () => {
      window.clearTimeout(fallbackTimer);
      setConnection('live');
    });
    source.addEventListener('unavailable', () => {
      window.clearTimeout(fallbackTimer);
      source?.close();
      setConnection('polling');
      setSseEnabled(false);
    });
    source.addEventListener('error', () => {
      window.clearTimeout(fallbackTimer);
      if (closed) return;
      source?.close();
      setConnection('polling');
      setSseEnabled(false);
    });

    return () => {
      closed = true;
      window.clearTimeout(fallbackTimer);
      source?.close();
    };
  }, [applyOrder, code, loadState, sseEnabled, terminal]);

  // Polling fallback (every 4s) when the live stream is not available.
  useEffect(() => {
    if (!code || sseEnabled || loadState === 'not_found' || loadState === 'invalid') return;
    const poll = () => {
      if (document.visibilityState === 'hidden') return;
      void load(undefined, true);
    };
    poll();
    const timer = window.setInterval(poll, 4000);
    return () => window.clearInterval(timer);
  }, [code, loadState, sseEnabled, load]);

  // While polling, retry the live stream every 20s so we go back to instant updates.
  useEffect(() => {
    if (sseEnabled || terminal) return;
    const retry = window.setInterval(() => {
      setConnection('connecting');
      setSseEnabled(true);
    }, 20_000);
    return () => window.clearInterval(retry);
  }, [sseEnabled, terminal]);

  const copyCode = async () => {
    if (!order) return;
    try {
      await navigator.clipboard.writeText(order.orderCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      /* ignore */
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      /* ignore */
    }
  };

  const currentIdx = order ? stepIndex(order.status) : 0;
  const progress = useMemo(() => {
    if (!order) return 0;
    if (order.status === 'completed') return 100;
    if (order.status === 'ready') return 100;
    if (order.status === 'preparing') return 50;
    return 0;
  }, [order]);

  const actorLabel = (actor: string) => t(ACTOR_LABEL[actor] ?? actor);

  let etaBlock: React.ReactNode = null;
  if (order && order.status !== 'cancelled') {
    if (order.status === 'received' || order.status === 'preparing') {
      if (order.etaMinutes && order.estimatedReadyAt) {
        const readyMs = Date.parse(order.estimatedReadyAt);
        const minutesLeft = Math.max(0, Math.ceil((readyMs - nowMs) / 60_000));
        const overdue = readyMs < nowMs;
        etaBlock = (
          <div className="track-eta">
            <span className="track-eta__icon">
              <Timer size={22} aria-hidden="true" />
            </span>
            <div className="track-eta__main">
              <span className="track-eta__label">{t('Estimated ready')}</span>
              <strong>
                {formatClock(order.estimatedReadyAt)} <small>WIB</small>
              </strong>
            </div>
            <div className="track-eta__side">
              <span className="track-eta__pill">
                {overdue
                  ? t('Any moment now')
                  : minutesLeft <= 1
                    ? t('Less than 1 min')
                    : t('~{minutes} min to go', { minutes: minutesLeft })}
              </span>
              {order.status === 'received' && (
                <span className="track-eta__ahead">
                  {order.aheadCount > 0
                    ? t('{count} orders ahead of you', { count: order.aheadCount })
                    : t('You’re next in line')}
                </span>
              )}
              {order.status === 'preparing' && <span className="track-eta__ahead">{t('Cooking now — hang tight')}</span>}
            </div>
          </div>
        );
      } else {
        etaBlock = (
          <div className="track-eta track-eta--waiting">
            <span className="track-eta__icon">
              <Loader2 size={22} className="spin" aria-hidden="true" />
            </span>
            <div className="track-eta__main">
              <span className="track-eta__label">{t('Estimating your wait')}</span>
              <strong>{t('Kitchen is accepting your order…')}</strong>
            </div>
          </div>
        );
      }
    } else if (order.status === 'ready') {
      etaBlock = (
        <div className="track-eta track-eta--ready">
          <span className="track-eta__icon">
            <CheckCircle2 size={22} aria-hidden="true" />
          </span>
          <div className="track-eta__main">
            <span className="track-eta__label">{t('Ready for pickup')}</span>
            <strong>
              {t('Since {time} WIB', { time: formatClock(order.readyAt ?? order.updatedAt) })}
            </strong>
          </div>
          <div className="track-eta__side">
            <span className="track-eta__pill">
              {t('Pay {total} at the counter', { total: formatRupiah(order.total) })}
            </span>
          </div>
        </div>
      );
    } else if (order.status === 'completed') {
      etaBlock = (
        <div className="track-eta track-eta--ready">
          <span className="track-eta__icon">
            <CheckCircle2 size={22} aria-hidden="true" />
          </span>
          <div className="track-eta__main">
            <span className="track-eta__label">{t('Order completed')}</span>
            <strong>
              {t('Picked up at {time} WIB', { time: formatClock(order.completedAt ?? order.updatedAt) })}
            </strong>
          </div>
        </div>
      );
    }
  }

  const connectionLabel =
    connection === 'live'
      ? t('Live updates on')
      : connection === 'polling'
        ? t('Auto-refresh every 4s')
        : t('Connecting…');
  const StatusIcon = order ? STATUS_ICONS[order.status] : ReceiptText;

  return (
    <div className="page page--track">
      <Navbar showLinks={false} />

      <main className="track-page">
        <div className="container track-page__inner">
          <Link href="/track" className="back-link">
            <ArrowLeft size={16} aria-hidden="true" /> {t('Track another order')}
          </Link>

          {loadState === 'loading' && (
            <div className="track-card track-card--loading" aria-busy="true" aria-label={t('Loading your order')}>
              <div className="skeleton skeleton--line" style={{ height: 16, width: '32%' }} />
              <div className="skeleton skeleton--line" style={{ height: 40, width: '72%', marginTop: 20 }} />
              <div className="skeleton skeleton--line" style={{ height: 14, width: '55%' }} />
              <div
                className="skeleton skeleton--line"
                style={{ height: 86, width: '100%', marginTop: 26, borderRadius: 22 }}
              />
              <div
                className="skeleton skeleton--line"
                style={{ height: 160, width: '100%', marginTop: 18, borderRadius: 22 }}
              />
              <p className="track-loading-text">
                <Loader2 size={17} className="spin" aria-hidden="true" /> {t('Looking up your ticket…')}
              </p>
            </div>
          )}

          {(loadState === 'not_found' || loadState === 'invalid') && (
            <div className="track-missing">
              <span className="track-missing__art" aria-hidden="true">
                {loadState === 'invalid' ? <KeyRound size={30} /> : <SearchX size={30} />}
              </span>
              <span className="eyebrow eyebrow--center">
                {loadState === 'invalid' ? t('Invalid code') : t('Order not found')}
              </span>
              <h1>
                {loadState === 'invalid'
                  ? t('That code looks a little off')
                  : t('We couldn’t find {code}', { code: code ?? t('that order') })}
              </h1>
              <p>
                {loadState === 'invalid'
                  ? t(
                      'Pickup codes look like K5-7Q2M — four letters or numbers after the K5 dash. Double-check your ticket and try again.'
                    )
                  : t(
                      'Double-check the code on your ticket. Codes are 4 characters after K5- and never use 0, O, 1 or I. Still stuck? Check My orders if you ordered while signed in, or ask the kitchen staff at the counter.'
                    )}
              </p>
              <div className="track-missing__actions">
                <Link href="/track" className="btn btn--primary btn--lg">
                  <SearchX size={18} aria-hidden="true" /> {t('Try another code')}
                </Link>
                <Link href="/#menu" className="btn btn--ghost btn--lg">
                  {t('Browse the menu')}
                </Link>
              </div>
            </div>
          )}

          {loadState === 'error' && (
            <div className="track-missing" role="alert">
              <span className="track-missing__art" aria-hidden="true">
                <WifiOff size={30} />
              </span>
              <span className="eyebrow eyebrow--center">{t('Connection hiccup')}</span>
              <h1>{t("We couldn't reach the kitchen")}</h1>
              <p>{errorMessage || t('Please check your connection and try again.')}</p>
              <div className="track-missing__actions">
                <button type="button" className="btn btn--primary btn--lg" onClick={() => void load()}>
                  <RefreshCw size={18} aria-hidden="true" /> {t('Try again')}
                </button>
                <Link href="/track" className="btn btn--ghost btn--lg">
                  {t('Use another code')}
                </Link>
              </div>
            </div>
          )}

          {loadState === 'ready' && order && (
            <>
              <section
                className={`track-card ${order.status === 'ready' ? 'is-ready' : ''} ${order.status === 'cancelled' ? 'is-cancelled' : ''} ${order.status === 'completed' ? 'is-completed' : ''}`}
                aria-live="polite"
              >
                <header className="track-card__top">
                  <span className={`conn-pill is-${connection}`}>
                    {connection === 'polling' ? (
                      <WifiOff size={13} aria-hidden="true" />
                    ) : (
                      <span className="conn-pill__dot" />
                    )}
                    {connectionLabel}
                  </span>
                  <span className="track-card__placed">
                    {t('Ordered {time} WIB', { time: formatDateTime(order.createdAt) })}
                  </span>
                </header>

                <div className="track-hero">
                  <div className="track-hero__text">
                    <div className="track-hero__status-row">
                      <span className={`status-orb is-${order.status}`} aria-hidden="true">
                        <StatusIcon size={24} />
                      </span>
                      <div>
                        <span className={`status-tag is-${order.status}`}>{t(STATUS_SHORT[order.status])}</span>
                        <h1>{t(STATUS_TITLE[order.status])}</h1>
                      </div>
                    </div>
                    <p>{t(STATUS_SUB[order.status])}</p>
                    <div className="track-hero__meta">
                      <span className="meta-pill">
                        <User size={14} aria-hidden="true" /> {order.customerName}
                      </span>
                      <span className="meta-pill">
                        {order.orderType === 'dine_in' ? (
                          <Utensils size={14} aria-hidden="true" />
                        ) : (
                          <ShoppingBag size={14} aria-hidden="true" />
                        )}
                        {t(ORDER_TYPE_LABEL[order.orderType])}
                      </span>
                      {order.isFlagged && order.status === 'received' && (
                        <span className="meta-pill meta-pill--warn">
                          <Clock3 size={14} aria-hidden="true" /> {t('Taking longer than usual')}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="track-code">
                    <span className="track-code__label">{t('Pickup code')}</span>
                    <strong className="track-code__value">{order.orderCode}</strong>
                    <button type="button" className="track-code__copy" onClick={copyCode}>
                      {copiedCode ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                      {copiedCode ? t('Copied!') : t('Copy code')}
                    </button>
                  </div>
                </div>

                {order.status === 'cancelled' ? (
                  <div className="track-banner track-banner--cancelled" role="status">
                    <XCircle size={20} aria-hidden="true" />
                    <span>
                      {order.cancelledAt
                        ? t(
                            'This order was cancelled at {time} WIB. Nothing was charged — please order again or talk to the kitchen staff.',
                            { time: formatClock(order.cancelledAt) }
                          )
                        : t(
                            'This order was cancelled. Nothing was charged — please order again or talk to the kitchen staff.'
                          )}
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="track-stepper" style={{ ['--progress' as string]: `${progress}%` }}>
                      <div className="track-stepper__track" aria-hidden="true">
                        <div className="track-stepper__fill" />
                      </div>
                      {ORDER_STEPS.map((step, index) => {
                        const done = order.status === 'completed' || currentIdx > index;
                        const active = order.status !== 'completed' && currentIdx === index;
                        const StepIcon = STEP_ICONS[index] ?? ReceiptText;
                        return (
                          <div key={step} className={`track-step ${done ? 'is-done' : ''} ${active ? 'is-active' : ''}`}>
                            <span className="track-step__node" aria-hidden="true">
                              {done ? <Check size={18} strokeWidth={3} /> : <StepIcon size={17} />}
                            </span>
                            <strong>{t(STATUS_SHORT[step])}</strong>
                            <span>{done ? t('Done') : active ? t('Now') : t('Next')}</span>
                          </div>
                        );
                      })}
                    </div>

                    {etaBlock}

                    {order.status === 'ready' && (
                      <div className="track-banner track-banner--ready" role="status">
                        <BellRing size={20} aria-hidden="true" />
                        <span>
                          {t('Your food is ready! Show')} <strong>{order.orderCode}</strong> {t('at the counter and pay')}{' '}
                          <strong>{formatRupiah(order.total)}</strong> {t('(cash or QRIS).')}
                        </span>
                      </div>
                    )}
                    {order.status === 'completed' && (
                      <div className="track-banner track-banner--done" role="status">
                        <CheckCircle2 size={20} aria-hidden="true" />
                        <span>
                          {t('Picked up and paid — thank you! We hope lunch was delicious. See you tomorrow.')}
                        </span>
                      </div>
                    )}
                  </>
                )}

                <div className="track-grid">
                  <div className="track-panel">
                    <h2>
                      {t('Your order')}{' '}
                      <span className="track-panel__count">
                        {t('{count} items', {
                          count: order.items.reduce((sum, item) => sum + item.quantity, 0),
                        })}
                      </span>
                    </h2>
                    <ul className="track-items">
                      {order.items.map((item) => (
                        <li key={item.id}>
                          <DishImage src={item.imageUrl} alt="" className="track-thumb" />
                          <div>
                            <strong>
                              {item.quantity}× {item.name}
                            </strong>
                            <span>{t('{price} each', { price: formatRupiah(item.unitPrice) })}</span>
                          </div>
                          <strong className="track-items__total">{formatRupiah(item.lineTotal)}</strong>
                        </li>
                      ))}
                    </ul>
                    {order.note && (
                      <div className="track-note">
                        <span className="track-note__icon" aria-hidden="true">
                          <MessageSquareText size={17} />
                        </span>
                        <div>
                          <span>{t('Note for the kitchen')}</span>
                          <p>{order.note}</p>
                        </div>
                      </div>
                    )}
                    <div className="track-total">
                      <span>{t('Total to pay at the counter')}</span>
                      <strong>{formatRupiah(order.total)}</strong>
                    </div>
                    <p className="track-pay">
                      {t('No online payment needed — pay cash or QRIS when you collect your order.')}
                    </p>
                  </div>

                  <div className="track-panel">
                    <h2>
                      {t('Timeline')}{' '}
                      <span className="track-panel__count">
                        {t('{count} updates', { count: order.events.length })}
                      </span>
                    </h2>
                    <ol className="track-timeline">
                      {order.events.map((event) => (
                        <li key={event.id} className={`is-${event.toStatus}`}>
                          <span className="track-timeline__dot" aria-hidden="true" />
                          <div className="track-timeline__body">
                            <strong>{event.note}</strong>
                            <span>
                              {formatDateTime(event.createdAt)} WIB ·{' '}
                              {event.actor === 'worker' ? (
                                <>
                                  <ChefHat
                                    size={12}
                                    aria-hidden="true"
                                    style={{ display: 'inline', verticalAlign: '-2px' }}
                                  />{' '}
                                </>
                              ) : null}
                              {actorLabel(event.actor)}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              </section>

              <div className="track-actions">
                <button type="button" className="btn btn--ghost" onClick={copyLink}>
                  {copiedLink ? <Check size={17} aria-hidden="true" /> : <Link2 size={17} aria-hidden="true" />}
                  {copiedLink ? t('Link copied!') : t('Copy tracking link')}
                </button>
                <Link href="/#menu" className="btn btn--dark">
                  {t('Order something else')}
                </Link>
              </div>
              <p className="track-footnote">
                <Clock3 size={14} aria-hidden="true" />{' '}
                {t('Keep this page open — it refreshes by itself whenever the kitchen updates your order.')}
              </p>
            </>
          )}
        </div>
      </main>

      <Footer />

      {celebrate && (
        <div className="confetti-layer" aria-hidden="true">
          {CONFETTI_PIECES.map((piece, index) => (
            <span
              key={index}
              className={`confetti-piece ${piece.round ? 'is-round' : ''}`}
              style={{
                left: `${piece.left}%`,
                background: piece.color,
                animationDelay: `${piece.delay}s`,
                animationDuration: `${piece.duration}s`,
                transform: `rotate(${piece.rotate}deg)`,
              }}
            />
          ))}
          <div className="celebrate-banner" role="status">
            <CheckCircle2 size={18} aria-hidden="true" /> {t('Your order is ready for pickup!')}
          </div>
        </div>
      )}
    </div>
  );
}
