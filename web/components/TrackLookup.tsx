'use client';

import { ArrowRight, BellRing, Clock3, KeyRound, Radar, ReceiptText, Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { formatClock, normalizeCodeClient } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import { DishImage } from './DishImage';
import { Footer } from './Footer';
import { Navbar } from './Navbar';

interface RecentOrder {
  code: string;
  name: string;
  at: string;
}

export function TrackLookup() {
  const { t } = useLanguage();
  const router = useRouter();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [recent, setRecent] = useState<RecentOrder[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem('kantin-recent-orders-v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setRecent(
            parsed
              .filter((entry) => entry && typeof entry.code === 'string')
              .slice(0, 5)
          );
        }
      }
    } catch {
      /* ignore */
    }
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduce) inputRef.current?.focus();
  }, []);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const code = normalizeCodeClient(value);
    if (!code) {
      setError(t('That doesn’t look like a pickup code. Codes look like K5-7Q2M.'));
      inputRef.current?.focus();
      return;
    }
    router.push(`/track/${code}`);
  };

  const onChange = (raw: string) => {
    // Auto-format as the student types: "7q2m" becomes "K5-7Q2M".
    const upper = raw.toUpperCase().replace(/[^A-Z0-9-]/g, '');
    setValue(upper);
    if (error) setError(null);
  };

  return (
    <div className="page page--track">
      <Navbar showLinks={false} />

      <main className="track-lookup">
        <div className="container track-lookup__inner">
          <div className="track-lookup__grid">
            <div className="track-lookup__copy">
              <span className="eyebrow">{t('Order tracking')}</span>
              <h1>{t("Where's my food?")}</h1>
              <p>
                {t(
                  "Enter the pickup code from your order confirmation and watch your ticket update live — from the moment the kitchen receives it until it's ready at the counter."
                )}
              </p>

              <form className="track-form" onSubmit={submit} noValidate>
                <label className="track-form__label" htmlFor="order-code">
                  {t('Pickup code')}
                </label>
                <div className={`track-form__row ${error ? 'has-error' : ''}`}>
                  <div className="track-form__input">
                    <KeyRound size={20} aria-hidden="true" />
                    <input
                      ref={inputRef}
                      id="order-code"
                      name="code"
                      type="text"
                      value={value}
                      onChange={(event) => onChange(event.target.value)}
                      placeholder="K5-7Q2M"
                      maxLength={10}
                      autoComplete="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? 'order-code-error' : undefined}
                    />
                  </div>
                  <button type="submit" className="btn btn--primary btn--lg">
                    <Radar size={19} aria-hidden="true" /> {t('Track order')}
                  </button>
                </div>
                {error ? (
                  <p id="order-code-error" className="track-form__error" role="alert">
                    {error}
                  </p>
                ) : (
                  <p className="track-form__hint">
                    {t('No spaces or dashes needed — type it exactly as printed on your ticket.')}
                  </p>
                )}
              </form>

              {recent.length > 0 && (
                <div className="track-recent">
                  <span className="track-recent__title">
                    <Clock3 size={15} aria-hidden="true" /> {t('Recent orders on this device')}
                  </span>
                  <div className="track-recent__list">
                    {recent.map((entry) => (
                      <Link key={entry.code} href={`/track/${entry.code}`} className="recent-chip">
                        <span className="recent-chip__code">{entry.code}</span>
                        <span className="recent-chip__meta">
                          {entry.name}
                          {entry.at ? ` · ${formatClock(entry.at)} WIB` : ''}
                        </span>
                        <ArrowRight size={15} aria-hidden="true" />
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <aside className="track-lookup__media" aria-label={t('How live tracking feels')}>
              <figure className="lookup-photo">
                <DishImage
                  src="/menu/hero-mie-aceh.png"
                  alt={t('Mie Aceh Daging served with crackers and pickles')}
                  className="lookup-photo__img"
                  priority
                />
                <figcaption className="lookup-photo__ticket">
                  <span className="lookup-photo__ticket-top">
                    <span className="live-tag">
                      <span className="live-tag__dot" /> {t('Live ticket')}
                    </span>
                    <span className="lookup-photo__eta">~12 min</span>
                  </span>
                  <strong className="lookup-photo__code">K5-7Q2M</strong>
                  <span className="lookup-photo__caption">{t('Mie Aceh Daging · ready at the counter')}</span>
                </figcaption>
              </figure>
            </aside>
          </div>

          <div className="track-perks">
            <div className="track-perk">
              <span className="track-perk__icon">
                <BellRing size={20} aria-hidden="true" />
              </span>
              <strong>{t('Live updates, automatically')}</strong>
              <p>{t('Your ticket refreshes itself the moment the kitchen starts cooking or marks your food ready.')}</p>
            </div>
            <div className="track-perk">
              <span className="track-perk__icon">
                <KeyRound size={20} aria-hidden="true" />
              </span>
              <strong>{t('No account needed')}</strong>
              <p>
                {t(
                  'The pickup code is all you need to track an order — signing in just keeps your order history handy.'
                )}
              </p>
            </div>
            <div className="track-perk">
              <span className="track-perk__icon">
                <Search size={20} aria-hidden="true" />
              </span>
              <strong>{t('Lost your code?')}</strong>
              <p>
                {t('Check')} <Link href="/akun">{t('My orders')}</Link>{' '}
                {t('if you ordered while signed in, or ask the kitchen staff at the counter.')}
              </p>
            </div>
          </div>

          <p className="track-lookup__foot">
            <ReceiptText size={15} aria-hidden="true" />{' '}
            {t(
              'Ordered without an account? Your pickup code is on the order confirmation screen — copy it or keep the tracking link.'
            )}
          </p>
        </div>
      </main>

      <Footer />
    </div>
  );
}
