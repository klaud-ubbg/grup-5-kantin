'use client';

import { ArrowLeft, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useLanguage } from '@/lib/i18n';
import { DishImage } from '../DishImage';
import { LanguageToggle } from '../LanguageToggle';
import { Logo } from '../Logo';

export interface AuthPoint {
  icon: LucideIcon;
  title: string;
  text: string;
}

interface AuthShellProps {
  eyebrow: string;
  title: ReactNode;
  lead: string;
  points: AuthPoint[];
  photoSrc: string;
  photoAlt: string;
  photoLabel: string;
  children: ReactNode;
}

/** Shared split-screen editorial layout for /login and /register. */
export function AuthShell({ eyebrow, title, lead, points, photoSrc, photoAlt, photoLabel, children }: AuthShellProps) {
  const { t } = useLanguage();

  return (
    <div className="auth-page">
      <header className="auth-topbar">
        <div className="container auth-topbar__inner">
          <Logo />
          <div className="auth-topbar__actions">
            <LanguageToggle />
            <Link href="/" className="btn btn--ghost btn--sm">
              <ArrowLeft size={15} aria-hidden="true" /> {t('Back to storefront')}
            </Link>
          </div>
        </div>
      </header>

      <main className="auth-main">
        <div className="container auth-grid">
          <aside className="auth-aside">
            <span className="eyebrow eyebrow--light">{eyebrow}</span>
            <h1 className="auth-aside__title">{title}</h1>
            <p className="auth-aside__lead">{lead}</p>

            <ul className="auth-points">
              {points.map(({ icon: Icon, title: pointTitle, text }) => (
                <li key={pointTitle}>
                  <span className="auth-points__icon" aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <div>
                    <strong>{pointTitle}</strong>
                    <span>{text}</span>
                  </div>
                </li>
              ))}
            </ul>

            <figure className="auth-photo">
              <DishImage src={photoSrc} alt={photoAlt} className="auth-photo__img" priority />
              <figcaption>{photoLabel}</figcaption>
            </figure>
          </aside>

          <section className="auth-panel">{children}</section>
        </div>
      </main>

      <p className="auth-foot">
        {t('Group 5 · Cloud Computing final project · Kantin UBBG ·')} <span>g5.cloud-projects.web.id</span>
      </p>
    </div>
  );
}
