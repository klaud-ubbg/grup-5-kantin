export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/** 18000 → "Rp 18.000" (deterministic, no ICU dependency). */
export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? '-' : '';
  const digits = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}Rp ${digits}`;
}

/** 2026-12-22T03:15:00.000Z → "2026-12-22 10:15 WIB" */
export function formatWib(iso: string | null | undefined): string {
  if (!iso) return '';
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return '';
  const shifted = new Date(time + WIB_OFFSET_MS).toISOString();
  return `${shifted.slice(0, 10)} ${shifted.slice(11, 16)} WIB`;
}

/** Start of the current day in Aceh/Western Indonesia time (UTC+7, no DST). */
export function startOfJakartaDay(now: Date): Date {
  const shifted = new Date(now.getTime() + WIB_OFFSET_MS);
  const startShifted = Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate());
  return new Date(startShifted - WIB_OFFSET_MS);
}

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
