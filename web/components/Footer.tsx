'use client';

import { useAuth } from './auth/AuthProvider';
import Link from 'next/link';
import { useLanguage } from '@/lib/i18n';
import { Logo } from './Logo';

export function Footer() {
  const { t } = useLanguage();
  const { user } = useAuth();

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__grid">
          <div className="footer__brand">
            <Logo variant="cream" />
            <p>
              {t(
                'Canteen pre-orders made simple for the UBBG campus community. Order ahead, track live, pick up without the queue.'
              )}
            </p>
            <span className="footer__live">
              <span className="footer__live-dot" /> {t('Live at g5.cloud-projects.web.id')}
            </span>
          </div>

          <div className="footer__col">
            <h4>{t('Explore')}</h4>
            <a href="/#menu">{t("Today's menu")}</a>
            <a href="/#how">{t('How it works')}</a>
            <Link href="/track">{t('Track an order')}</Link>
          </div>

          <div className="footer__col">
            <h4>{t('Account')}</h4>
            <Link href="/login">{t('Sign in')}</Link>
            <Link href="/register">{t('Create account')}</Link>
            <Link href="/akun">{t('My orders')}</Link>
            {user?.role !== 'customer' && <Link href="/admin">{t('Kitchen console')}</Link>}
          </div>

          <div className="footer__col">
            <h4>{t('Project')}</h4>
            <span>Group 5 — Kantin Online</span>
            <span>Cloud Computing · ILKOM REG-01</span>
            <span>Universitas Bina Bangsa Getsempena</span>
            <span>World: g5.cloud-projects.web.id</span>
          </div>

          <div className="footer__col">
            <h4>{t('Runs on')}</h4>
            <div className="footer__stack">
              <span>Vercel</span>
              <span>Render</span>
              <span>Upstash Redis</span>
              <span>Supabase</span>
              <span>GitHub Actions</span>
            </div>
          </div>
        </div>

        <div className="footer__bottom">
          <span>{t('© 2026 Group 5 · Kantin Online. Built for the Cloud Computing final project.')}</span>
          <span>{t('Demo app · dummy data only · no real payments are processed.')}</span>
        </div>
      </div>
    </footer>
  );
}
