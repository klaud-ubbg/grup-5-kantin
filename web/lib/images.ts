import { API_URL } from './api';

/**
 * Menu photos are served from two places:
 *  - seed photos:  '/menu/<slug>.png'  → bundled with the Next.js app
 *  - local uploads: '/uploads/<id>.png' → served by the API on its own origin
 *  - Supabase Storage uploads: absolute https URLs → used as-is
 */
export function resolveImageUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const value = raw.trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('/uploads/')) return `${API_URL}${value}`;
  if (value.startsWith('/')) return value;
  return null;
}
