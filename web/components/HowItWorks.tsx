'use client';

import { ArrowRight, Flame, ScanLine, UtensilsCrossed } from 'lucide-react';
import { useLanguage } from '@/lib/i18n';

const STEPS = [
  {
    number: '01',
    icon: UtensilsCrossed,
    title: 'Pick your favourites',
    text: 'Browse today’s canteen menu, add dishes to your bag, and tell the kitchen your name. No app download needed.',
  },
  {
    number: '02',
    icon: Flame,
    title: 'We fire up the wok',
    text: 'Your order lands in the kitchen the second you place it. A live ETA appears on your ticket once the kitchen accepts it.',
  },
  {
    number: '03',
    icon: ScanLine,
    title: 'Show your code & go',
    text: 'Walk up when your ticket turns Ready, show your K5 pickup code, pay at the counter and enjoy lunch without the queue.',
  },
];

const FLOW = [
  { title: 'Received', text: 'Order saved in Supabase Postgres' },
  { title: 'Queued', text: 'Job pushed to an Upstash Redis Stream' },
  { title: 'Prepared', text: 'Kitchen console updates your ticket live' },
  { title: 'Ready', text: 'Collect at the counter, pay, enjoy' },
];

export function HowItWorks() {
  const { t } = useLanguage();

  return (
    <section className="how" id="how">
      <div className="container">
        <div className="how__head">
          <div>
            <span className="eyebrow eyebrow--light">{t('How it works')}</span>
            <h2 className="section-title section-title--light">
              {t('Three taps to lunch.')}
              <br />
              <span className="how__title-muted">{t('Zero time in line.')}</span>
            </h2>
          </div>
          <p className="how__lead">
            {t(
              'Kantin Online is a micro-service canteen pre-order system: a Vercel storefront, a Render orders API, an Upstash Redis queue and a worker that wakes the kitchen — wired together so your ticket updates itself.'
            )}
          </p>
        </div>

        <div className="how__steps">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <article key={step.number} className="how-card">
                <div className="how-card__top">
                  <span className="how-card__num">{step.number}</span>
                  <span className="how-card__icon">
                    <Icon size={22} aria-hidden="true" />
                  </span>
                </div>
                <h3>{t(step.title)}</h3>
                <p>{t(step.text)}</p>
              </article>
            );
          })}
        </div>

        <div className="how__strip">
          {FLOW.map((item, index) => (
            <div key={item.title} className="how__strip-item">
              <div>
                <strong>{t(item.title)}</strong>
                <span>{t(item.text)}</span>
              </div>
              {index < FLOW.length - 1 && <ArrowRight size={18} className="how__strip-arrow" aria-hidden="true" />}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
