'use client';

import { Languages } from 'lucide-react';
import { useLanguage } from '@/lib/i18n';

/**
 * Compact language switch: shows the language you will switch TO.
 * English page -> "ID" (Baca dalam Bahasa Indonesia)
 * Indonesian page -> "EN" (Read in English)
 */
export function LanguageToggle({ className = '' }: { className?: string }) {
  const { lang, toggleLang } = useLanguage();
  const target = lang === 'en' ? 'id' : 'en';
  const label = lang === 'en' ? 'Baca dalam Bahasa Indonesia' : 'Read in English';

  return (
    <button
      type="button"
      className={`lang-toggle ${className}`.trim()}
      onClick={toggleLang}
      lang={target}
      aria-label={label}
      title={label}
    >
      <Languages size={15} aria-hidden="true" />
      <span className="lang-toggle__code">{target === 'id' ? 'ID' : 'EN'}</span>
    </button>
  );
}
