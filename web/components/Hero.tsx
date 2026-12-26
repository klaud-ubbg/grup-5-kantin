'use client';

import {
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CreditCard,
  Flame,
  Radar,
  ReceiptText,
  Radio,
  ShoppingBag,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { formatRupiah } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import type { PublicStatus } from '@/lib/types';
import { DishImage } from './DishImage';

const SLIDES = [
  {
    src: '/menu/hero-mie-aceh.png',
    name: 'Mie Aceh Daging',
    tag: 'Signature',
    price: 18000,
    alt: 'Mie Aceh Daging served with crackers and pickles',
    desc: 'Thick yellow noodles in a rich spicy curry broth with shredded beef and crunchy shallots.',
  },
  {
    src: '/menu/nasi-gurih-ayam.png',
    name: 'Nasi Gurih Ayam',
    tag: 'Popular',
    price: 17000,
    alt: 'Nasi Gurih Ayam with grilled chicken and cucumber',
    desc: 'Coconut-infused rice with grilled chicken, sambal, and fresh cucumber.',
  },
  {
    src: '/menu/ayam-tangkap.png',
    name: 'Ayam Tangkap',
    tag: "Chef's pick",
    price: 20000,
    alt: 'Ayam Tangkap, crisp fried chicken with curry leaves',
    desc: 'Crisp fried chicken tossed with fragrant curry leaves and green chilies.',
  },
  {
    src: '/menu/pisang-goreng-keju.png',
    name: 'Pisang Goreng Keju',
    tag: 'Sweet',
    price: 10000,
    alt: 'Pisang Goreng Keju with melted cheese and chocolate',
    desc: 'Golden fried banana with melted cheese and a drizzle of chocolate.',
  },
  {
    src: '/menu/es-teh-tarik.png',
    name: 'Es Teh Tarik',
    tag: 'Fresh',
    price: 7000,
    alt: 'Es Teh Tarik, frothy iced milk tea',
    desc: 'Frothy pulled milk tea, served ice-cold.',
  },
] as const;

const SLIDE_COUNT = SLIDES.length;
const AUTOPLAY_MS = 4200;

/** 3D cover-flow carousel of featured dishes: the hero photo rotates by itself. */
function HeroCarousel() {
  const { t } = useLanguage();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  const goNext = useCallback(() => setActive((current) => (current + 1) % SLIDE_COUNT), []);
  const goPrev = useCallback(() => setActive((current) => (current - 1 + SLIDE_COUNT) % SLIDE_COUNT), []);

  useEffect(() => {
    if (paused) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      setActive((current) => (current + 1) % SLIDE_COUNT);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <div
      className="hero-stage"
      role="group"
      aria-roledescription="carousel"
      aria-label={t('Featured dish carousel')}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          goPrev();
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          goNext();
        }
      }}
    >
      <div className="hero-stage__deck">
        {SLIDES.map((slide, index) => {
          const diff = (index - active + SLIDE_COUNT) % SLIDE_COUNT;
          const position = diff === 0 ? 'active' : diff === 1 ? 'next' : diff === SLIDE_COUNT - 1 ? 'prev' : 'hidden';
          const isActive = position === 'active';
          const isSide = position === 'prev' || position === 'next';
          return (
            <figure
              key={slide.name}
              className={`hero-slide is-${position}`}
              aria-hidden={!isActive}
              onClick={isSide ? () => setActive(index) : undefined}
            >
              <div className="hero-slide__photo">
                <DishImage
                  src={slide.src}
                  alt={isActive ? t(slide.alt) : ''}
                  className="hero-slide__img"
                  priority={index === 0}
                />
              </div>
              <figcaption className="hero-slide__caption">
                <span className="hero-slide__eyebrow">
                  {t("Today's pick")} · {t(slide.tag)}
                </span>
                <div className="hero-slide__row">
                  <strong>{slide.name}</strong>
                  <span className="hero-slide__price">{formatRupiah(slide.price)}</span>
                </div>
                <p className="hero-slide__desc">{t(slide.desc)}</p>
              </figcaption>
            </figure>
          );
        })}
      </div>

      <div className="hero-stage__controls">
        <div className="hero-stage__dots" role="tablist" aria-label={t('Featured dishes')}>
          {SLIDES.map((slide, index) => (
            <button
              key={slide.name}
              type="button"
              role="tab"
              aria-selected={index === active}
              aria-label={t('Show {name}', { name: slide.name })}
              className={`hero-dot ${index === active ? 'is-active' : ''}`}
              onClick={() => setActive(index)}
            />
          ))}
        </div>
        <div className="hero-stage__nav">
          <span className="hero-stage__count" aria-live="polite">
            {String(active + 1).padStart(2, '0')} / {String(SLIDE_COUNT).padStart(2, '0')}
          </span>
          <button type="button" className="hero-arrow" onClick={goPrev} aria-label={t('Previous dish')}>
            <ChevronLeft size={17} aria-hidden="true" />
          </button>
          <button type="button" className="hero-arrow" onClick={goNext} aria-label={t('Next dish')}>
            <ChevronRight size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

const PREVIEW_STEPS = [
  { key: 'received', label: 'Received', icon: ReceiptText, note: 'Order K5-7Q2M is saved and queued for the kitchen.' },
  { key: 'preparing', label: 'Preparing', icon: Flame, note: 'Mie Aceh Daging is on the wok right now.' },
  { key: 'ready', label: 'Ready', icon: BellRing, note: 'Collect at the counter — no queue, no stress.' },
] as const;

function LiveTicketPreview() {
  const { t } = useLanguage();
  const [step, setStep] = useState(1);

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const timer = window.setInterval(() => setStep((current) => (current + 1) % PREVIEW_STEPS.length), 3200);
    return () => window.clearInterval(timer);
  }, []);

  const active = PREVIEW_STEPS[step];
  const ActiveIcon = active.icon;

  return (
    <div className="hero-ticket" aria-label={t('Preview of Kantin Online live order tracking')}>
      <div className="hero-ticket__top">
        <span className="live-tag">
          <span className="live-tag__dot" /> {t('Live ticket preview')}
        </span>
        <span className="hero-ticket__eta">{t('ETA ~12 min')}</span>
      </div>

      <div className="hero-ticket__code-row">
        <div>
          <span className="hero-ticket__label">{t('Pickup code')}</span>
          <span className="hero-ticket__code">K5-7Q2M</span>
        </div>
        <span key={active.key} className={`hero-ticket__status is-${active.key}`}>
          <ActiveIcon size={15} aria-hidden="true" /> {t(active.label)}
        </span>
      </div>

      <div className="preview-steps">
        {PREVIEW_STEPS.map((item, index) => {
          const Icon = item.icon;
          const done = index < step;
          const isActive = index === step;
          return (
            <div key={item.key} className={`preview-step ${done ? 'is-done' : ''} ${isActive ? 'is-active' : ''}`}>
              <span className="preview-step__node" aria-hidden="true">
                {done ? <Check size={14} strokeWidth={3} /> : <Icon size={14} />}
              </span>
              <span className="preview-step__label">{t(item.label)}</span>
            </div>
          );
        })}
      </div>

      <p className="hero-ticket__note" key={`${active.key}-note`}>
        {t(active.note)}
      </p>

      <div className="hero-ticket__items">
        <div className="hero-ticket__item">
          <DishImage src="/menu/mie-aceh-daging.png" alt="" className="hero-ticket__thumb" />
          <div>
            <strong>Mie Aceh Daging</strong>
            <span>1× · {formatRupiah(18000)}</span>
          </div>
        </div>
        <div className="hero-ticket__item">
          <DishImage src="/menu/es-teh-tarik.png" alt="" className="hero-ticket__thumb" />
          <div>
            <strong>Es Teh Tarik</strong>
            <span>1× · {formatRupiah(7000)}</span>
          </div>
        </div>
      </div>

      <div className="hero-ticket__total">
        <span>{t('Total · pay at the counter')}</span>
        <strong>{formatRupiah(25000)}</strong>
      </div>
    </div>
  );
}

interface HeroProps {
  status: PublicStatus | null;
  menuCount: number | null;
  categoryCount: number | null;
}

export function Hero({ status, menuCount, categoryCount }: HeroProps) {
  const { t } = useLanguage();
  const stats = [
    {
      value: menuCount !== null ? `${menuCount}` : '—',
      label: t('dishes & drinks on the menu'),
    },
    {
      value: categoryCount !== null ? `${categoryCount}` : '—',
      label: t('fresh categories, one kitchen'),
    },
    {
      value: `~${t('{minutes} min', { minutes: status?.etaHintMinutes ?? 10 })}`,
      label: t('current kitchen wait'),
    },
    {
      value: `${status?.activeOrders ?? 0}`,
      label: t('orders cooking right now'),
    },
  ];

  return (
    <section className="hero" id="top">
      <div className="container hero__grid">
        <div className="hero__copy">
          <span className="hero__kicker">
            <span className="hero__kicker-dot" /> {t('Kantin UBBG · Pre-order canteen')}
          </span>
          <h1 className="hero__title">
            {t('Skip the queue.')}
            <br />
            <span>{t('Lunch is ready when you are.')}</span>
          </h1>
          <p className="hero__lead">
            {t(
              'Pre-order canteen favourites, follow your ticket live from the kitchen, and collect the moment your meal is ready — pay at the counter, no app download needed.'
            )}
          </p>
          <div className="hero__actions">
            <a className="btn btn--primary btn--lg" href="#menu">
              <ShoppingBag size={18} aria-hidden="true" /> {t('Order now')}
            </a>
            <Link className="btn btn--ghost btn--lg" href="/track">
              <Radar size={18} aria-hidden="true" /> {t('Track an order')}
            </Link>
          </div>

          <ul className="hero__perks">
            <li>
              <span className="hero__perk-icon">
                <Clock3 size={18} aria-hidden="true" />
              </span>
              <div>
                <strong>{t('Pickup in minutes')}</strong>
                <span>{t('Cooked to order, never reheated')}</span>
              </div>
            </li>
            <li>
              <span className="hero__perk-icon">
                <Radio size={18} aria-hidden="true" />
              </span>
              <div>
                <strong>{t('Live order updates')}</strong>
                <span>{t('Received → Preparing → Ready')}</span>
              </div>
            </li>
            <li>
              <span className="hero__perk-icon">
                <CreditCard size={18} aria-hidden="true" />
              </span>
              <div>
                <strong>{t('Pay at the counter')}</strong>
                <span>{t('Cash or QRIS, no hidden fees')}</span>
              </div>
            </li>
          </ul>
        </div>

        <div className="hero__media">
          <HeroCarousel />
          <LiveTicketPreview />
        </div>
      </div>

      <div className="container">
        <dl className="hero__stats">
          {stats.map((stat) => (
            <div key={stat.label} className="hero__stat">
              <dt>{stat.value}</dt>
              <dd>{stat.label}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
