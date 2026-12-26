'use client';

import { AlertTriangle, ArrowRight, ShoppingBag, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchMenu, fetchPublicStatus } from '@/lib/api';
import { formatRupiah } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import type { MenuItem, MenuResponse, Order, PublicStatus } from '@/lib/types';
import { CartDrawer, type CartLine } from './CartDrawer';
import { Footer } from './Footer';
import { Hero } from './Hero';
import { HowItWorks } from './HowItWorks';
import { MenuSection } from './MenuSection';
import { Navbar } from './Navbar';

const CART_KEY = 'kantin-cart-v1';
const MAX_QTY = 20;

function readCart(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(CART_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: Record<string, number> = {};
    for (const [id, qty] of Object.entries(parsed)) {
      const value = Number(qty);
      if (typeof id === 'string' && Number.isInteger(value) && value > 0) clean[id] = Math.min(value, MAX_QTY);
    }
    return clean;
  } catch {
    return {};
  }
}

export function HomeClient() {
  const { t } = useLanguage();
  const [menu, setMenu] = useState<MenuResponse | null>(null);
  const [menuLoading, setMenuLoading] = useState(true);
  const [menuError, setMenuError] = useState<string | null>(null);
  const [status, setStatus] = useState<PublicStatus | null>(null);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [hydrated, setHydrated] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<number | null>(null);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 4200);
  }, []);

  const loadMenu = useCallback(async (signal?: AbortSignal) => {
    setMenuLoading(true);
    setMenuError(null);
    try {
      const data = await fetchMenu(signal);
      if (signal?.aborted) return;
      setMenu(data);
    } catch (error) {
      if ((error as Error).name === 'AbortError') return;
      setMenuError((error as Error).message || t('Please check your connection and try again.'));
    } finally {
      if (!signal?.aborted) setMenuLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const savedCart = readCart();
    setCart(savedCart);
    setHydrated(true);
    void loadMenu(controller.signal);

    const loadStatus = () => {
      fetchPublicStatus(controller.signal)
        .then((data) => {
          if (!controller.signal.aborted) setStatus(data);
        })
        .catch(() => undefined);
    };
    loadStatus();
    const statusTimer = window.setInterval(loadStatus, 30_000);
    const menuTimer = window.setInterval(() => {
      fetchMenu(controller.signal)
        .then((data) => {
          if (!controller.signal.aborted) setMenu(data);
        })
        .catch(() => undefined);
    }, 60_000);

    return () => {
      controller.abort();
      window.clearInterval(statusTimer);
      window.clearInterval(menuTimer);
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    };
  }, [loadMenu]);

  // Persist the cart + prune items that were removed or sold out.
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      /* storage unavailable */
    }
  }, [cart, hydrated]);

  useEffect(() => {
    if (!hydrated || !menu) return;
    const byId = new Map(menu.items.map((item) => [item.id, item]));
    const removed: string[] = [];
    let changed = false;
    const next: Record<string, number> = {};
    for (const [id, qty] of Object.entries(cart)) {
      const item = byId.get(id);
      if (!item || !item.isAvailable) {
        removed.push(item ? item.name : t('An item'));
        changed = true;
      } else {
        next[id] = qty;
      }
    }
    if (changed) {
      setCart(next);
      if (removed.length > 0)
        showNotice(
          t('{name} is no longer available and was removed from your cart.', { name: removed.join(', ') })
        );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menu, hydrated]);

  const itemsById = useMemo(() => new Map((menu?.items ?? []).map((item) => [item.id, item])), [menu]);

  const lines: CartLine[] = useMemo(() => {
    const result: CartLine[] = [];
    for (const [id, quantity] of Object.entries(cart)) {
      const item = itemsById.get(id);
      if (item && quantity > 0) result.push({ item, quantity });
    }
    return result;
  }, [cart, itemsById]);

  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0);
  const total = lines.reduce((sum, line) => sum + line.item.price * line.quantity, 0);

  const addItem = useCallback((item: MenuItem) => {
    setCart((current) => {
      const nextQty = Math.min(MAX_QTY, (current[item.id] ?? 0) + 1);
      if (nextQty === (current[item.id] ?? 0)) {
        showNotice(t('You can order up to {count} of {name} at once.', { count: MAX_QTY, name: item.name }));
        return current;
      }
      return { ...current, [item.id]: nextQty };
    });
  }, [showNotice]);

  const decItem = useCallback((item: MenuItem) => {
    setCart((current) => {
      const qty = current[item.id] ?? 0;
      if (qty <= 1) {
        const next = { ...current };
        delete next[item.id];
        return next;
      }
      return { ...current, [item.id]: qty - 1 };
    });
  }, []);

  const removeItem = useCallback((item: MenuItem) => {
    setCart((current) => {
      const next = { ...current };
      delete next[item.id];
      return next;
    });
  }, []);

  const clearCart = useCallback(() => setCart({}), []);

  const handleOrderPlaced = useCallback((_order: Order) => {
    fetchPublicStatus()
      .then(setStatus)
      .catch(() => undefined);
    fetchMenu()
      .then(setMenu)
      .catch(() => undefined);
  }, []);

  const retryMenu = useCallback(() => void loadMenu(), [loadMenu]);

  return (
    <div className={`page page--home ${itemCount > 0 && !cartOpen ? 'has-mobile-bar' : ''}`}>
      <Navbar status={status} cartCount={itemCount} onCartOpen={() => setCartOpen(true)} />

      <main>
        <Hero status={status} menuCount={menu ? menu.items.length : null} categoryCount={menu ? menu.categories.length : null} />
        <MenuSection
          menu={menu}
          loading={menuLoading && !menu}
          error={menuError}
          onRetry={retryMenu}
          cart={cart}
          onAdd={addItem}
          onInc={addItem}
          onDec={decItem}
        />
        <HowItWorks />
      </main>

      <Footer />

      {itemCount > 0 && !cartOpen && (
        <div className="mobile-bar">
          <div className="mobile-bar__info">
            <strong>
              {t('{count} items', { count: itemCount })}
            </strong>
            <span>{formatRupiah(total)}</span>
          </div>
          <button type="button" className="btn btn--primary" onClick={() => setCartOpen(true)}>
            <ShoppingBag size={17} aria-hidden="true" /> {t('View cart')} <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      {notice && (
        <div className="toast" role="status">
          <AlertTriangle size={17} aria-hidden="true" />
          <p>{notice}</p>
          <button type="button" onClick={() => setNotice(null)} aria-label={t('Dismiss notification')}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      <CartDrawer
        open={cartOpen}
        lines={lines}
        onClose={() => setCartOpen(false)}
        onInc={addItem}
        onDec={decItem}
        onRemove={removeItem}
        onClear={clearCart}
        onOrderPlaced={handleOrderPlaced}
      />
    </div>
  );
}
