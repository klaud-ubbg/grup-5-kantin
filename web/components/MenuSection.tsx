'use client';

import {
  Clock,
  CloudOff,
  Cookie,
  CupSoda,
  IceCreamBowl,
  Info,
  LayoutGrid,
  Minus,
  Plus,
  RefreshCw,
  Search,
  SearchX,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatRupiah } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import type { MenuItem, MenuResponse } from '@/lib/types';
import { DishImage } from './DishImage';

interface MenuSectionProps {
  menu: MenuResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  cart: Record<string, number>;
  onAdd: (item: MenuItem) => void;
  onInc: (item: MenuItem) => void;
  onDec: (item: MenuItem) => void;
}

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  mains: UtensilsCrossed,
  snacks: Cookie,
  drinks: CupSoda,
  desserts: IceCreamBowl,
};

function MenuSkeleton() {
  return (
    <div className="menu-grid" aria-hidden="true">
      {Array.from({ length: 6 }).map((_, index) => (
        <div key={index} className="menu-card menu-card--skeleton">
          <div className="skeleton skeleton--photo" />
          <div className="menu-card__body">
            <div className="skeleton skeleton--line skeleton--w60" />
            <div className="skeleton skeleton--line skeleton--w90" />
            <div className="skeleton skeleton--line skeleton--w40" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function MenuSection({ menu, loading, error, onRetry, cart, onAdd, onInc, onDec }: MenuSectionProps) {
  const { t } = useLanguage();
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [query, setQuery] = useState('');

  const categories = menu?.categories ?? [];
  const items = menu?.items ?? [];

  const visibleItems = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items.filter((item) => {
      if (activeCategory !== 'all' && item.categoryId !== activeCategory) return false;
      if (!needle) return true;
      return (
        item.name.toLowerCase().includes(needle) ||
        item.description.toLowerCase().includes(needle) ||
        t(item.description).toLowerCase().includes(needle) ||
        (item.badge ?? '').toLowerCase().includes(needle)
      );
    });
  }, [items, activeCategory, query]);

  const countFor = (categoryId: string) =>
    categoryId === 'all' ? items.length : items.filter((item) => item.categoryId === categoryId).length;

  const clearFilters = () => {
    setActiveCategory('all');
    setQuery('');
  };

  return (
    <section className="menu-section" id="menu">
      <div className="container">
        <div className="section-head">
          <div>
            <span className="eyebrow">Today&apos;s menu</span>
            <h2 className="section-title">
              Fresh from the <span className="section-title__accent">campus kitchen</span>
            </h2>
            <p className="section-sub">
              Aceh classics, comfort snacks and cold drinks — all cooked to order. Prices are in Rupiah and you pay at
              the counter.
            </p>
          </div>
          <label className="search-box">
            <Search size={18} aria-hidden="true" />
            <span className="sr-only">{t('Search the menu')}</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search dishes, drinks…"
              autoComplete="off"
            />
          </label>
        </div>

        <div className="chips" role="tablist" aria-label={t('Menu categories')}>
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === 'all'}
            className={`chip ${activeCategory === 'all' ? 'is-active' : ''}`}
            onClick={() => setActiveCategory('all')}
          >
            <LayoutGrid size={15} aria-hidden="true" /> {t('All')} <span className="chip__count">{countFor('all')}</span>
          </button>
          {categories.map((category) => {
            const Icon = CATEGORY_ICONS[category.slug] ?? UtensilsCrossed;
            return (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={activeCategory === category.id}
                className={`chip ${activeCategory === category.id ? 'is-active' : ''}`}
                onClick={() => setActiveCategory(category.id)}
              >
                <Icon size={15} aria-hidden="true" /> {t(category.name)}{' '}
                <span className="chip__count">{countFor(category.id)}</span>
              </button>
            );
          })}
        </div>

        {loading && <MenuSkeleton />}

        {!loading && error && (
          <div className="state-card" role="alert">
            <span className="state-card__icon">
              <CloudOff size={26} aria-hidden="true" />
            </span>
            <h3>{t('The kitchen is still connecting')}</h3>
            <p>{error}</p>
            <button type="button" className="btn btn--primary" onClick={onRetry}>
              <RefreshCw size={17} aria-hidden="true" /> {t('Try again')}
            </button>
          </div>
        )}

        {!loading && !error && visibleItems.length === 0 && (
          <div className="state-card">
            <span className="state-card__icon">
              <SearchX size={26} aria-hidden="true" />
            </span>
            <h3>{t('No dishes match your search')}</h3>
            <p>{t('Try another keyword or browse all categories.')}</p>
            <button type="button" className="btn btn--ghost" onClick={clearFilters}>
              {t('Clear filters')}
            </button>
          </div>
        )}

        {!loading && !error && visibleItems.length > 0 && (
          <div className="menu-grid">
            {visibleItems.map((item) => {
              const quantity = cart[item.id] ?? 0;
              return (
                <article
                  key={item.id}
                  className={`menu-card ${!item.isAvailable ? 'is-soldout' : ''} ${quantity > 0 ? 'is-picked' : ''}`}
                >
                  <div className="menu-card__media">
                    <DishImage src={item.imageUrl} alt={item.name} className="menu-card__img" />
                    <div className="menu-card__tags">
                      {item.badge && <span className="menu-card__badge">{t(item.badge)}</span>}
                      {!item.isAvailable && <span className="menu-card__soldout">{t('Sold out')}</span>}
                    </div>
                  </div>

                  <div className="menu-card__body">
                    <div className="menu-card__head">
                      <h3>{item.name}</h3>
                      <span className="menu-card__price">{formatRupiah(item.price)}</span>
                    </div>
                    <p className="menu-card__desc">{t(item.description)}</p>

                    <div className="menu-card__foot">
                      <span className="menu-card__time">
                        <Clock size={14} aria-hidden="true" /> {t('{minutes} min', { minutes: item.prepMinutes })}
                      </span>
                      {item.isAvailable ? (
                        quantity > 0 ? (
                          <div className="stepper" aria-label={t('Quantity for {name}', { name: item.name })}>
                            <button
                              type="button"
                              onClick={() => onDec(item)}
                              aria-label={t('Remove one {name}', { name: item.name })}
                            >
                              <Minus size={16} aria-hidden="true" />
                            </button>
                            <span aria-live="polite">{quantity}</span>
                            <button
                              type="button"
                              onClick={() => onInc(item)}
                              aria-label={t('Add one more {name}', { name: item.name })}
                            >
                              <Plus size={16} aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <button type="button" className="add-btn" onClick={() => onAdd(item)}>
                            <Plus size={16} aria-hidden="true" /> {t('Add')}
                          </button>
                        )
                      ) : (
                        <button type="button" className="add-btn add-btn--disabled" disabled>
                          {t('Sold out')}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <p className="menu-footnote">
          <Info size={15} aria-hidden="true" /> Allergens? Add a note in your cart — the kitchen will read it before
          cooking.
        </p>
      </div>
    </section>
  );
}
