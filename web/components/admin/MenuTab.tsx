'use client';

import {
  AlertTriangle,
  Cookie,
  CupSoda,
  IceCreamBowl,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  UtensilsCrossed,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiRequestError, createMenuItem, fetchAdminMenu, updateMenuItem, uploadMenuImage } from '@/lib/api';
import { formatRupiah } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import type { MenuItem, MenuResponse } from '@/lib/types';
import { DishImage } from '../DishImage';
import type { Notify } from './AdminClient';

interface MenuTabProps {
  isAdmin: boolean;
  token: string;
  notify: Notify;
  onUnauthorized: () => void;
}

const MAX_PNG_BYTES = 4 * 1024 * 1024;

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  mains: UtensilsCrossed,
  snacks: Cookie,
  drinks: CupSoda,
  desserts: IceCreamBowl,
};

interface FormState {
  name: string;
  categoryId: string;
  description: string;
  price: string;
  prepMinutes: string;
  imageUrl: string;
  badge: string;
  isAvailable: boolean;
  isFeatured: boolean;
}

const EMPTY_FORM: FormState = {
  name: '',
  categoryId: '',
  description: '',
  price: '',
  prepMinutes: '5',
  imageUrl: '',
  badge: '',
  isAvailable: true,
  isFeatured: false,
};

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiRequestError) return error.message;
  return (error as Error)?.message || fallback;
}

function categoryIcon(slug: string): LucideIcon {
  return CATEGORY_ICONS[slug] ?? UtensilsCrossed;
}

export function MenuTab({ isAdmin, token, notify, onUnauthorized }: MenuTabProps) {
  const { t } = useLanguage();
  const [menu, setMenu] = useState<MenuResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadedBytes, setUploadedBytes] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(
    async (silent: boolean) => {
      if (!silent) setRefreshing(true);
      try {
        const data = await fetchAdminMenu(token);
        setMenu(data);
        setError(null);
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
    [token, onUnauthorized, t]
  );

  useEffect(() => {
    void refresh(true);
  }, [refresh]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, categoryId: menu?.categories[0]?.id ?? '' });
    setFormError(null);
    setUploadError(null);
    setUploadedBytes(null);
    setModalOpen(true);
  };

  const openEdit = (item: MenuItem) => {
    setEditing(item);
    setForm({
      name: item.name,
      categoryId: item.categoryId,
      description: item.description,
      price: String(item.price),
      prepMinutes: String(item.prepMinutes),
      imageUrl: item.imageUrl,
      badge: item.badge ?? '',
      isAvailable: item.isAvailable,
      isFeatured: item.isFeatured,
    });
    setFormError(null);
    setUploadError(null);
    setUploadedBytes(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving || uploading) return;
    setModalOpen(false);
  };

  // Escape closes the modal + lock background scroll.
  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeModal();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalOpen, saving, uploading]);

  const toggleAvailability = async (item: MenuItem) => {
    if (togglingId) return;
    setTogglingId(item.id);
    const next = !item.isAvailable;
    try {
      await updateMenuItem(token, item.id, { isAvailable: next });
      setMenu((current) =>
        current
          ? {
              ...current,
              items: current.items.map((entry) =>
                entry.id === item.id ? { ...entry, isAvailable: next } : entry
              ),
            }
          : current
      );
      notify(
        next
          ? t('{name} is back on the menu.', { name: item.name })
          : t('{name} marked as sold out — students can no longer order it.', { name: item.name }),
        'success'
      );
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 401) {
        onUnauthorized();
        return;
      }
      notify(errorMessage(err, t('Something went wrong. Please try again.')), 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file || uploading) return;
    setUploadError(null);
    setUploadedBytes(null);
    const looksLikePng = file.type === 'image/png' || /\.png$/i.test(file.name);
    if (!looksLikePng) {
      setUploadError(t('Please choose a PNG file — JPG, WebP and other formats are not accepted.'));
      return;
    }
    if (file.size > MAX_PNG_BYTES) {
      setUploadError(
        t('That PNG is {size} MB. The maximum size is 4 MB.', { size: (file.size / (1024 * 1024)).toFixed(1) })
      );
      return;
    }
    setUploading(true);
    try {
      const upload = await uploadMenuImage(token, file);
      setForm((current) => ({ ...current, imageUrl: upload.url }));
      setUploadedBytes(upload.bytes);
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setUploadError(errorMessage(err, t('Something went wrong. Please try again.')));
    } finally {
      setUploading(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving || uploading) return;
    setFormError(null);

    const name = form.name.trim();
    const price = Number(form.price);
    const prepMinutes = Number(form.prepMinutes);
    const description = form.description.trim();
    const badge = form.badge.trim();
    const imageUrl = form.imageUrl.trim();

    if (name.length < 2) return setFormError(t('Please enter a dish name (at least 2 characters).'));
    if (!form.categoryId) return setFormError(t('Please choose a category.'));
    if (!Number.isInteger(price) || price < 500 || price > 500000)
      return setFormError(t('Price must be a whole number between Rp 500 and Rp 500,000.'));
    if (!Number.isInteger(prepMinutes) || prepMinutes < 1 || prepMinutes > 60)
      return setFormError(t('Prep time must be a whole number between 1 and 60 minutes.'));
    if (description.length > 240) return setFormError(t('Description is too long (240 characters max).'));
    if (imageUrl && !/^https?:\/\//i.test(imageUrl) && !imageUrl.startsWith('/')) {
      return setFormError(t('The photo URL must start with https:// or /. Or upload a PNG instead.'));
    }

    const payload = {
      categoryId: form.categoryId,
      name,
      description,
      price,
      prepMinutes,
      imageUrl,
      badge: badge || null,
      isAvailable: form.isAvailable,
      isFeatured: form.isFeatured,
    };

    setSaving(true);
    try {
      if (editing) {
        await updateMenuItem(token, editing.id, payload);
        notify(t('{name} updated.', { name }), 'success');
      } else {
        await createMenuItem(token, payload);
        notify(t('{name} added to the menu.', { name }), 'success');
      }
      setModalOpen(false);
      await refresh(true);
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setFormError(errorMessage(err, t('Something went wrong. Please try again.')));
    } finally {
      setSaving(false);
    }
  };

  const categories = menu?.categories ?? [];
  const items = menu?.items ?? [];

  const groups = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return categories
      .filter((category) => categoryFilter === 'all' || category.id === categoryFilter)
      .map((category) => ({
        category,
        items: items.filter((item) => {
          if (item.categoryId !== category.id) return false;
          if (!needle) return true;
          return (
            item.name.toLowerCase().includes(needle) ||
            item.description.toLowerCase().includes(needle) ||
            (item.badge ?? '').toLowerCase().includes(needle)
          );
        }),
      }))
      .filter((group) => group.items.length > 0);
  }, [categories, items, categoryFilter, query]);

  const soldOutCount = items.filter((item) => !item.isAvailable).length;

  return (
    <div className="menu-tab">
      <div className="admin-page-head">
        <div>
          <span className="eyebrow">{t('Menu management')}</span>
          <h1>{t("Today's menu")}</h1>
          <p>
            {t(
              'Toggle items as sold out, adjust prices and prep times, or add something new with its own PNG photo. Changes are live on the storefront immediately.'
            )}
          </p>
        </div>
        <div className="admin-page-head__actions">
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => void refresh(false)}
            disabled={refreshing}
          >
            <RefreshCw size={15} className={refreshing ? 'spin' : ''} aria-hidden="true" /> {t('Refresh')}
          </button>
          {isAdmin && (
<button type="button" className="btn btn--primary btn--sm" onClick={openCreate}>
            <Plus size={16} aria-hidden="true" /> {t('Add menu item')}
          </button>
)}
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

      <div className="menu-toolbar">
        <div className="menu-toolbar__chips">
          <button
            type="button"
            className={`chip ${categoryFilter === 'all' ? 'is-active' : ''}`}
            onClick={() => setCategoryFilter('all')}
          >
            {t('All')} <span className="chip__count">{items.length}</span>
          </button>
          {categories.map((category) => {
            const Icon = categoryIcon(category.slug);
            return (
              <button
                key={category.id}
                type="button"
                className={`chip ${categoryFilter === category.id ? 'is-active' : ''}`}
                onClick={() => setCategoryFilter(category.id)}
              >
                <Icon size={15} aria-hidden="true" /> {t(category.name)}{' '}
                <span className="chip__count">{items.filter((item) => item.categoryId === category.id).length}</span>
              </button>
            );
          })}
        </div>
        <label className="search-box search-box--sm">
          <Search size={17} aria-hidden="true" />
          <span className="sr-only">{t('Search menu items')}</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('Search menu items…')}
          />
        </label>
      </div>

      <div className="menu-summary-line">
        <span>
          <strong>{items.length}</strong> {t('items on the menu')}
        </span>
        <span className="dot-sep">·</span>
        <span>
          <strong>{items.length - soldOutCount}</strong> {t('available')}
        </span>
        <span className="dot-sep">·</span>
        <span className={soldOutCount > 0 ? 'is-warn' : ''}>
          <strong>{soldOutCount}</strong> {t('sold out')}
        </span>
      </div>

      {loading && !menu ? (
        <div className="menu-list">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="menu-row menu-row--skeleton">
              <div className="skeleton" style={{ width: 60, height: 60, borderRadius: 12 }} />
              <div style={{ flex: 1 }}>
                <div className="skeleton skeleton--line" style={{ width: '35%', height: 15 }} />
                <div className="skeleton skeleton--line" style={{ width: '60%' }} />
              </div>
            </div>
          ))}
        </div>
      ) : groups.length === 0 ? (
        <div className="state-card">
          <span className="state-card__icon">
            <UtensilsCrossed size={26} aria-hidden="true" />
          </span>
          <h3>{t('No menu items match')}</h3>
          <p>{t('Try a different keyword, or add a new dish with the “Add menu item” button.')}</p>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => {
              setQuery('');
              setCategoryFilter('all');
            }}
          >
            {t('Clear filters')}
          </button>
        </div>
      ) : (
        <div className="menu-groups">
          {groups.map(({ category, items: groupItems }) => {
            const Icon = categoryIcon(category.slug);
            return (
              <section key={category.id} className="menu-group">
                <header className="menu-group__head">
                  <h2>
                    <Icon size={17} aria-hidden="true" /> {t(category.name)}
                  </h2>
                  <span>{t('{count} items', { count: groupItems.length })}</span>
                </header>
                <ul className="menu-list">
                  {groupItems.map((item) => (
                    <li key={item.id} className={`menu-row ${!item.isAvailable ? 'is-off' : ''}`}>
                      <DishImage src={item.imageUrl} alt="" className="menu-row__thumb" />
                      <div className="menu-row__main">
                        <div className="menu-row__title">
                          <strong>{item.name}</strong>
                          {item.badge && <span className="menu-row__badge">{t(item.badge)}</span>}
                          {item.isFeatured && (
                            <span className="menu-row__badge menu-row__badge--featured">{t('Featured')}</span>
                          )}
                          {!item.isAvailable && <span className="menu-row__off">{t('Sold out')}</span>}
                        </div>
                        <p className="menu-row__desc">{item.description || t('No description yet.')}</p>
                      </div>
                      <div className="menu-row__cell">
                        <span className="menu-row__label">{t('Price')}</span>
                        <strong>{formatRupiah(item.price)}</strong>
                      </div>
                      <div className="menu-row__cell">
                        <span className="menu-row__label">{t('Prep time')}</span>
                        <strong>{t('{minutes} min', { minutes: item.prepMinutes })}</strong>
                      </div>
                      <div className="menu-row__cell menu-row__cell--switch">
                        <span className="menu-row__label">{t('Available')}</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={item.isAvailable}
                          aria-label={t('{name} availability', { name: item.name })}
                          className={`switch ${item.isAvailable ? 'is-on' : ''}`}
                          disabled={togglingId === item.id}
                          onClick={() => void toggleAvailability(item)}
                        >
                          <span className="switch__knob" />
                        </button>
                      </div>
                      {isAdmin && (
<button
                        type="button"
                        className="icon-btn menu-row__edit"
                        onClick={() => openEdit(item)}
                        aria-label={t('Edit {name}', { name: item.name })}
                        title={t('Edit {name}', { name: item.name })}
                      >
                        <Pencil size={16} aria-hidden="true" />
                      </button>
)}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="modal-layer" role="presentation">
          <button
            type="button"
            className="modal-layer__backdrop"
            aria-label={t('Close dialog')}
            onClick={closeModal}
          />
          <div
            className="modal-card modal-card--wide"
            role="dialog"
            aria-modal="true"
            aria-labelledby="menu-modal-title"
          >
            <header className="modal-card__head">
              <div>
                <span className="eyebrow">{editing ? t('Edit item') : t('New item')}</span>
                <h2 id="menu-modal-title">{editing ? editing.name : t('Add a menu item')}</h2>
              </div>
              <button
                type="button"
                className="cart-drawer__close"
                onClick={closeModal}
                aria-label={t('Close dialog')}
              >
                <X size={19} aria-hidden="true" />
              </button>
            </header>

            <form className="menu-form" onSubmit={submit} noValidate>
              <div className="menu-form__grid">
                <div className="menu-form__photo menu-form__span2">
                  <div className="photo-preview">
                    {form.imageUrl ? (
                      <DishImage
                        src={form.imageUrl}
                        alt={t('Dish photo preview')}
                        className="photo-preview__img"
                      />
                    ) : (
                      <span className="photo-preview__empty">
                        <ImagePlus size={24} aria-hidden="true" /> {t('No photo yet')}
                      </span>
                    )}
                  </div>
                  <div className="photo-controls">
                    <span className="photo-controls__label">{t('Dish photo — PNG, max 4 MB')}</span>
                    <div className="photo-controls__buttons">
                      <input
                        ref={fileInputRef}
                        type="file"
                        name="imageFile"
                        accept="image/png"
                        className="sr-only"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          void handleFile(file).finally(() => {
                            if (fileInputRef.current) fileInputRef.current.value = '';
                          });
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn--dark btn--sm"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploading || saving}
                      >
                        {uploading ? (
                          <>
                            <Loader2 size={15} className="spin" aria-hidden="true" /> {t('Uploading…')}
                          </>
                        ) : (
                          <>
                            <Upload size={15} aria-hidden="true" /> {form.imageUrl ? t('Replace PNG') : t('Upload PNG')}
                          </>
                        )}
                      </button>
                      {form.imageUrl && (
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => {
                            setForm((current) => ({ ...current, imageUrl: '' }));
                            setUploadedBytes(null);
                            setUploadError(null);
                          }}
                          disabled={uploading || saving}
                        >
                          <Trash2 size={15} aria-hidden="true" /> {t('Remove')}
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      className="photo-controls__url"
                      value={form.imageUrl}
                      onChange={(event) => {
                        setUploadError(null);
                        setUploadedBytes(null);
                        setForm((current) => ({ ...current, imageUrl: event.target.value }));
                      }}
                      placeholder={t('or paste an image URL, e.g. /menu/mie-aceh-daging.png')}
                      aria-label={t('Image URL')}
                      spellCheck={false}
                    />
                    <small className="photo-controls__hint">
                      {uploadedBytes
                        ? t('PNG uploaded ({size} KB). Save the item to publish it.', {
                            size: Math.max(1, Math.round(uploadedBytes / 1024)),
                          })
                        : t(
                            'Upload a PNG straight from your device, or reuse a stock photo like /menu/pisang-goreng-keju.png.'
                          )}
                    </small>
                    {uploadError && (
                      <p className="form-error" role="alert">
                        {uploadError}
                      </p>
                    )}
                  </div>
                </div>

                <label className="form-field menu-form__span2">
                  <span>
                    {t('Name')} <em>*</em>
                  </span>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                    placeholder={t('e.g. Mie Aceh Daging')}
                    maxLength={60}
                    required
                  />
                </label>

                <label className="form-field">
                  <span>
                    {t('Category')} <em>*</em>
                  </span>
                  <select
                    value={form.categoryId}
                    onChange={(event) => setForm((current) => ({ ...current, categoryId: event.target.value }))}
                  >
                    {categories.length === 0 && <option value="">{t('No categories')}</option>}
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {t(category.name)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="form-field">
                  <span>
                    {t('Price (Rp)')} <em>*</em>
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={500}
                    max={500000}
                    step={500}
                    value={form.price}
                    onChange={(event) => setForm((current) => ({ ...current, price: event.target.value }))}
                    placeholder="15000"
                    required
                  />
                </label>

                <label className="form-field">
                  <span>
                    {t('Prep time (minutes)')} <em>*</em>
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={60}
                    value={form.prepMinutes}
                    onChange={(event) => setForm((current) => ({ ...current, prepMinutes: event.target.value }))}
                    required
                  />
                </label>

                <label className="form-field">
                  <span>{t('Badge (optional)')}</span>
                  <input
                    type="text"
                    value={form.badge}
                    onChange={(event) => setForm((current) => ({ ...current, badge: event.target.value }))}
                    placeholder={t('Signature, New, Popular…')}
                    maxLength={20}
                  />
                </label>

                <label className="form-field menu-form__span2">
                  <span>{t('Description')}</span>
                  <textarea
                    value={form.description}
                    onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                    placeholder={t('Short, appetising description shown on the menu card.')}
                    rows={2}
                    maxLength={240}
                  />
                </label>

                <div className="menu-form__toggles menu-form__span2">
                  <label className="check-toggle">
                    <input
                      type="checkbox"
                      checked={form.isAvailable}
                      onChange={(event) => setForm((current) => ({ ...current, isAvailable: event.target.checked }))}
                    />
                    <span className="switch" aria-hidden="true">
                      <span className="switch__knob" />
                    </span>
                    {t('Available to order')}
                  </label>
                  <label className="check-toggle">
                    <input
                      type="checkbox"
                      checked={form.isFeatured}
                      onChange={(event) => setForm((current) => ({ ...current, isFeatured: event.target.checked }))}
                    />
                    <span className="switch" aria-hidden="true">
                      <span className="switch__knob" />
                    </span>
                    {t('Featured item')}
                  </label>
                </div>
              </div>

              {formError && (
                <p className="form-error" role="alert">
                  {formError}
                </p>
              )}

              <footer className="menu-form__actions">
                <button type="button" className="btn btn--ghost" onClick={closeModal} disabled={saving || uploading}>
                  {t('Cancel')}
                </button>
                <button type="submit" className="btn btn--primary" disabled={saving || uploading}>
                  {saving ? (
                    <>
                      <Loader2 size={17} className="spin" aria-hidden="true" /> {t('Saving…')}
                    </>
                  ) : editing ? (
                    t('Save changes')
                  ) : (
                    t('Add to menu')
                  )}
                </button>
              </footer>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
