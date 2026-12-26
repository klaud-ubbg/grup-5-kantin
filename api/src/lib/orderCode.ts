import { randomInt } from 'node:crypto';

// No 0/O/1/I — codes are read aloud and typed by hand at the counter.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ORDER_CODE_REGEX = /^K5-[A-HJ-NP-Z2-9]{4}$/;

/** Generates a pickup code such as `K5-7Q2M` (≈ 1,048,576 combinations). */
export function generateOrderCode(): string {
  let body = '';
  for (let i = 0; i < 4; i += 1) body += ALPHABET[randomInt(ALPHABET.length)];
  return `K5-${body}`;
}

/** Accepts "7q2m", "k5 7q2m" or "K5-7Q2M" and returns "K5-7Q2M". */
export function normalizeOrderCode(raw: string): string {
  const cleaned = String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  const body = cleaned.startsWith('K5') ? cleaned.slice(2) : cleaned;
  return `K5-${body}`;
}

export function isValidOrderCode(code: string): boolean {
  return ORDER_CODE_REGEX.test(code);
}
