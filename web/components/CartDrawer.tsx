'use client';

import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  LayoutGrid,
  Loader2,
  MapPin,
  Minus,
  Plus,
  ReceiptText,
  ShoppingBag,
  Trash2,
  UserRound,
  Utensils,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ApiRequestError, createOrder } from '@/lib/api';
import { formatClock, formatRupiah } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import type { MenuItem, Order, OrderType } from '@/lib/types';
import { useAuth } from './auth/AuthProvider';
import { DishImage } from './DishImage';

export interface CartLine {
  item: MenuItem;
  quantity: number;
}

interface CartDrawerProps {
  open: boolean;
  lines: CartLine[];
  onClose: () => void;
  onInc: (item: MenuItem) => void;
  onDec: (item: MenuItem) => void;
  onRemove: (item: MenuItem) => void;
  onClear: () => void;
  onOrderPlaced: (order: Order) => void;
}

const NAME_KEY = 'kantin-customer-name-v1';
const TYPE_KEY = 'kantin-order-type-v1';
const RECENT_KEY = 'kantin-recent-orders-v1';

export function CartDrawer({ open, lines, onClose, onInc, onDec, onRemove, onClear, onOrderPlaced }: CartDrawerProps) {
  const { t } = useLanguage();
  const { user, token } = useAuth();
  const [name, setName] = useState('');
  const [orderType, setOrderType] = useState<OrderType>('pickup');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placed, setPlaced] = useState<Order | null>(null);
  const [copied, setCopied] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const previousFocus = useRef<Element | null>(null);

  const itemCount = useMemo(() => lines.reduce((sum, line) => sum + line.quantity, 0), [lines]);
  const total = useMemo(() => lines.reduce((sum, line) => sum + line.item.price * line.quantity, 0), [lines]);

  // Restore the last used name / order type (handy for repeat orders).
  useEffect(() => {
    try {
      const savedName = window.localStorage.getItem(NAME_KEY);
      if (savedName) setName(savedName);
      const savedType = window.localStorage.getItem(TYPE_KEY);
      if (savedType === 'dine_in' || savedType === 'pickup') setOrderType(savedType);
    } catch {
      /* storage unavailable (private mode) */
    }
  }, []);

  // Signed-in customers get their account name filled in automatically.
  useEffect(() => {
    if (!user) return;
    setName((current) => (current.trim().length > 0 ? current : user.name));
  }, [user]);

  // Lock page scroll + Escape to close + basic focus handling.
  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => {
      // Never steal focus if the user (or an automated test) already moved inside the drawer.
      const active = document.activeElement;
      if (active instanceof HTMLElement && drawerRef.current?.contains(active)) return;
      if (placed) closeRef.current?.focus();
      else if (lines.length > 0) nameRef.current?.focus();
      else closeRef.current?.focus();
    }, 80);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimer);
      if (previousFocus.current instanceof HTMLElement) previousFocus.current.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // When the drawer closes after a successful order, reset the success screen.
  useEffect(() => {
    if (!open && placed) {
      window.setTimeout(() => {
        setPlaced(null);
        setNote('');
        setCopied(false);
      }, 260);
    }
  }, [open, placed]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || lines.length === 0) return;
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setError(t('Please tell the kitchen your name (at least 2 characters).'));
      nameRef.current?.focus();
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const order = await createOrder(
        {
          customerName: cleanName,
          orderType,
          note: note.trim(),
          items: lines.map((line) => ({ menuItemId: line.item.id, quantity: line.quantity })),
        },
        token
      );
      try {
        window.localStorage.setItem(NAME_KEY, cleanName);
        window.localStorage.setItem(TYPE_KEY, orderType);
        const rawRecent = window.localStorage.getItem(RECENT_KEY);
        const recent = rawRecent ? JSON.parse(rawRecent) : [];
        const nextRecent = [
          { code: order.orderCode, name: cleanName, at: order.createdAt },
          ...(Array.isArray(recent) ? recent.filter((entry) => entry?.code !== order.orderCode) : []),
        ].slice(0, 5);
        window.localStorage.setItem(RECENT_KEY, JSON.stringify(nextRecent));
      } catch {
        /* ignore */
      }
      setPlaced(order);
      onOrderPlaced(order);
      onClear();
    } catch (err) {
      if (err instanceof ApiRequestError) setError(err.message);
      else setError(t('Something went wrong while placing your order. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const copyCode = async () => {
    if (!placed) return;
    try {
      await navigator.clipboard.writeText(placed.orderCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div className={`cart-layer ${open ? 'is-open' : ''}`} aria-hidden={!open}>
      <button
        type="button"
        className="cart-layer__backdrop"
        aria-label={t('Close cart')}
        tabIndex={open ? 0 : -1}
        onClick={onClose}
      />

      <aside
        ref={drawerRef}
        className="cart-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={placed ? t('Order confirmed') : t('Your cart')}
      >
        {placed ? (
          <div className="cart-success">
            <button ref={closeRef} type="button" className="cart-drawer__close" onClick={onClose} aria-label={t('Close')}>
              <X size={20} aria-hidden="true" />
            </button>

            <span className="cart-success__badge" aria-hidden="true">
              <CheckCircle2 size={30} />
            </span>
            <span className="eyebrow">{t('Order confirmed')}</span>
            <h2>{t("You're in the queue, {name}.", { name: placed.customerName.split(' ')[0] })}</h2>
            <p className="cart-success__sub">{t('Show this pickup code at the counter when your order is ready:')}</p>

            <div className="code-ticket">
              <span className="code-ticket__label">{t('Pickup code')}</span>
              <strong className="code-ticket__code">{placed.orderCode}</strong>
              <button type="button" className="code-ticket__copy" onClick={copyCode}>
                {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                {copied ? t('Copied!') : t('Copy code')}
              </button>
            </div>

            <ul className="cart-success__items">
              {placed.items.map((item) => (
                <li key={item.id}>
                  <DishImage src={item.imageUrl} alt="" className="cart-thumb" />
                  <span>
                    {item.quantity}× {item.name}
                  </span>
                  <strong>{formatRupiah(item.lineTotal)}</strong>
                </li>
              ))}
            </ul>
            <div className="cart-success__total">
              <span>
                {t('Total · {type} · placed {time} WIB', {
                  type: t(placed.orderType === 'dine_in' ? 'Dine-in' : 'Pickup'),
                  time: formatClock(placed.createdAt),
                })}
              </span>
              <strong>{formatRupiah(placed.total)}</strong>
            </div>

            <Link href={`/track/${placed.orderCode}`} className="btn btn--primary btn--lg btn--block" onClick={onClose}>
              {t('Track my order live')} <ArrowRight size={18} aria-hidden="true" />
            </Link>
            {user && (
              <Link href="/akun" className="btn btn--ghost btn--block" onClick={onClose}>
                <ReceiptText size={16} aria-hidden="true" /> {t('Saved to my orders')}
              </Link>
            )}
            <button type="button" className="btn btn--ghost btn--block" onClick={onClose}>
              {t('Order something else')}
            </button>
            <p className="cart-success__hint">
              {t(
                'Tip: keep the tracking page open — it updates the moment the kitchen starts cooking and when your food is ready. Pay at the counter when you collect.'
              )}
            </p>
          </div>
        ) : (
          <>
            <header className="cart-drawer__head">
              <div>
                <span className="eyebrow">{t('Your order')}</span>
                <h2>
                  {t('Cart')} {itemCount > 0 && <span className="cart-drawer__count">{itemCount}</span>}
                </h2>
              </div>
              <button
                ref={closeRef}
                type="button"
                className="cart-drawer__close"
                onClick={onClose}
                aria-label={t('Close cart')}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </header>

            {lines.length === 0 ? (
              <div className="cart-empty">
                <span className="cart-empty__icon" aria-hidden="true">
                  <ShoppingBag size={30} />
                </span>
                <h3>{t('Your cart is still empty')}</h3>
                <p>
                  {t("Pick something delicious from today's menu — Mie Aceh Daging is a campus favourite.")}
                </p>
                <button type="button" className="btn btn--primary" onClick={onClose}>
                  <LayoutGrid size={16} aria-hidden="true" /> {t('Browse the menu')}
                </button>
              </div>
            ) : (
              <form className="cart-form" onSubmit={submit} noValidate>
                <div className="cart-drawer__body">
                  <ul className="cart-lines">
                    {lines.map(({ item, quantity }) => (
                      <li key={item.id} className="cart-line">
                        <DishImage src={item.imageUrl} alt="" className="cart-thumb" />
                        <div className="cart-line__info">
                          <strong>{item.name}</strong>
                          <span>{t('{price} each', { price: formatRupiah(item.price) })}</span>
                          <div className="cart-line__controls">
                            <div
                              className="stepper stepper--sm"
                              aria-label={t('Quantity for {name}', { name: item.name })}
                            >
                              <button
                                type="button"
                                onClick={() => onDec(item)}
                                aria-label={t('Remove one {name}', { name: item.name })}
                              >
                                <Minus size={14} aria-hidden="true" />
                              </button>
                              <span>{quantity}</span>
                              <button
                                type="button"
                                onClick={() => onInc(item)}
                                aria-label={t('Add one more {name}', { name: item.name })}
                              >
                                <Plus size={14} aria-hidden="true" />
                              </button>
                            </div>
                            <button
                              type="button"
                              className="cart-line__remove"
                              onClick={() => onRemove(item)}
                              aria-label={t('Remove {name} from cart', { name: item.name })}
                            >
                              <Trash2 size={15} aria-hidden="true" /> {t('Remove')}
                            </button>
                          </div>
                        </div>
                        <strong className="cart-line__total">{formatRupiah(item.price * quantity)}</strong>
                      </li>
                    ))}
                  </ul>

                  {user ? (
                    <div className="cart-account">
                      <span className="cart-account__icon" aria-hidden="true">
                        <UserRound size={17} />
                      </span>
                      <div>
                        <strong>{t('Ordering as {name}', { name: user.name })}</strong>
                        <span>{t('{email} · saved to your order history', { email: user.email })}</span>
                      </div>
                      <Link href="/akun" onClick={onClose} className="cart-account__link">
                        {t('My orders')}
                      </Link>
                    </div>
                  ) : (
                    <div className="cart-account cart-account--guest">
                      <span className="cart-account__icon" aria-hidden="true">
                        <UserRound size={17} />
                      </span>
                      <div>
                        <strong>{t('Checking out as a guest')}</strong>
                        <span>{t('Sign in to keep this order in your account history.')}</span>
                      </div>
                      <Link href="/login" className="cart-account__link">
                        {t('Sign in')}
                      </Link>
                    </div>
                  )}

                  <div className="cart-field">
                    <span className="cart-field__label">{t('How will you enjoy it?')}</span>
                    <div className="segmented" role="radiogroup" aria-label={t('Order type')}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={orderType === 'pickup'}
                        className={orderType === 'pickup' ? 'is-active' : ''}
                        onClick={() => setOrderType('pickup')}
                      >
                        <ShoppingBag size={16} aria-hidden="true" /> {t('Pickup')}
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={orderType === 'dine_in'}
                        className={orderType === 'dine_in' ? 'is-active' : ''}
                        onClick={() => setOrderType('dine_in')}
                      >
                        <Utensils size={16} aria-hidden="true" /> {t('Dine-in')}
                      </button>
                    </div>
                  </div>

                  <label className="cart-field">
                    <span className="cart-field__label">
                      {t('Your name')} <span className="cart-field__req">*</span>
                    </span>
                    <div className="input-wrap">
                      <MapPin size={16} aria-hidden="true" />
                      <input
                        ref={nameRef}
                        type="text"
                        name="customerName"
                        value={name}
                        onChange={(event) => {
                          setName(event.target.value);
                          if (error) setError(null);
                        }}
                        placeholder={t('e.g. Alya Putri')}
                        maxLength={60}
                        autoComplete="given-name"
                        required
                        aria-invalid={Boolean(error && name.trim().length < 2)}
                      />
                    </div>
                    <small>
                      {t("We'll call this name (and your code) at the counter — no account needed to order.")}
                    </small>
                  </label>

                  <label className="cart-field">
                    <span className="cart-field__label">
                      {t('Note for the kitchen')} <span className="cart-field__opt">{t('optional')}</span>
                    </span>
                    <textarea
                      name="note"
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      placeholder={t('Less spicy, no onions, extra sambal…')}
                      rows={2}
                      maxLength={240}
                    />
                  </label>

                  {error && (
                    <p className="form-error" role="alert">
                      {error}
                    </p>
                  )}
                </div>

                <footer className="cart-drawer__foot">
                  <div className="cart-totals">
                    <div>
                      <span>
                        {t('Subtotal')} · {t('{count} items', { count: itemCount })}
                      </span>
                      <span>{formatRupiah(total)}</span>
                    </div>
                    <div>
                      <span>{t('Service fee')}</span>
                      <span className="cart-totals__free">{t('Free')}</span>
                    </div>
                    <div className="cart-totals__grand">
                      <span>{t('Total to pay at counter')}</span>
                      <strong>{formatRupiah(total)}</strong>
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="btn btn--primary btn--lg btn--block"
                    disabled={submitting || lines.length === 0}
                  >
                    {submitting ? (
                      <>
                        <Loader2 size={19} className="spin" aria-hidden="true" /> {t('Sending to the kitchen…')}
                      </>
                    ) : (
                      <>
                        {t('Place order')} · {formatRupiah(total)} <ArrowRight size={18} aria-hidden="true" />
                      </>
                    )}
                  </button>
                  <p className="cart-drawer__fineprint">
                    {t('No online payment — pay cash or QRIS when you pick up your meal.')}
                  </p>
                </footer>
              </form>
            )}
          </>
        )}
      </aside>
    </div>
  );
}
