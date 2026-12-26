import type { AuthUser } from './types';

/** Keeps only same-site relative paths so ?next= can't redirect off the storefront. */
export function sanitizeNextPath(value: string | string[] | undefined | null, fallback: string | null = null): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) return fallback;
  if (trimmed.startsWith('/login') || trimmed.startsWith('/register')) return fallback;
  return trimmed;
}

/** Where to send a signed-in user: an explicit safe ?next= first, else the role home. */
export function destinationFor(user: AuthUser, nextPath: string | null = null): string {
  if (nextPath && user.role === 'customer' && nextPath.startsWith('/admin')) return '/akun';
  if (nextPath) return nextPath;
  return user.role === 'staff' ? '/admin' : '/akun';
}
