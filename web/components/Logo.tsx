'use client';

import Link from 'next/link';
import { useLanguage } from '@/lib/i18n';

export function LogoMark({ size = 40, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <rect width="512" height="512" rx="116" fill="#1F5D42"/>
      <path d="M186 170l50 50 100-112" stroke="#F0B24A" strokeWidth="40" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      <rect x="84" y="262" width="344" height="34" rx="17" fill="#F7F1E4"/>
      <path d="M112 296h288c-8 70-66 120-144 120s-136-50-144-120Z" fill="#F7F1E4"/>
      <rect x="200" y="408" width="112" height="28" rx="14" fill="#F7F1E4"/> </svg>
  );
}

interface LogoProps {
  variant?: 'ink' | 'cream';
  size?: number;
  href?: string;
  compact?: boolean;
  className?: string;
  showTag?: boolean;
}

export function Logo({ variant = 'ink', size = 40, href = '/', compact = false, className = '', showTag = true }: LogoProps) {
  const { t } = useLanguage();
  return (
    <Link href={href} className={`logo logo--${variant} ${className}`} aria-label={t('Kantin Online home')}>
      <LogoMark size={size} className="logo__mark" />
      {!compact && (
        <span className="logo__text">
          <span className="logo__word">
            Kantin<span className="logo__word-accent">Online</span>
          </span>
          {showTag && <span className="logo__tag">{t('Pre-order canteen · Kantin UBBG')}</span>}
        </span>
      )}
    </Link>
  );
}
