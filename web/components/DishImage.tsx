'use client';

import { UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import { useLanguage } from '@/lib/i18n';
import { resolveImageUrl } from '@/lib/images';

interface DishImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  priority?: boolean;
  width?: number;
  height?: number;
}

/**
 * Real food photo for a dish or placeholder tile when no image exists.
 * Resolves seed photos (/menu/…), local dev uploads (/uploads/… on the API)
 * and Supabase Storage public URLs.
 */
export function DishImage({ src, alt, className = '', priority = false, width, height }: DishImageProps) {
  const { t } = useLanguage();
  const resolved = resolveImageUrl(src);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!resolved || failedSrc === resolved) {
    return (
      <div className={`dish-fallback ${className}`} role="img" aria-label={`${alt} — ${t('no photo yet')}`}>
        <UtensilsCrossed size={28} aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={resolved}
      alt={alt}
      className={className}
      width={width}
      height={height}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailedSrc(resolved)}
    />
  );
}
