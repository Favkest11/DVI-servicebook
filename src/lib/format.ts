// Deterministic formatting (identical output on server and browser,
// so there are no hydration mismatches).
import { CURRENCY_SYMBOL, DISTANCE_UNIT } from './constants';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const NBSP = ' ';

export function formatNumber(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function formatMileage(n: number | null | undefined): string {
  return n == null ? '—' : `${formatNumber(n)}${NBSP}${DISTANCE_UNIT}`;
}

export function formatMoney(n: number | null | undefined): string {
  return n == null ? '—' : `${CURRENCY_SYMBOL}${formatNumber(n)}`;
}

function toDate(d: Date | string): Date {
  return typeof d === 'string' ? new Date(d) : d;
}

/** "November 19, 2026" (UTC — dates are stored as noon UTC) */
export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return '—';
  const date = toDate(d);
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}

/** "11/19/2026" */
export function formatDateShort(d: Date | string | null | undefined): string {
  if (!d) return '—';
  const date = toDate(d);
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}/${date.getUTCFullYear()}`;
}

/** Date -> "YYYY-MM-DD" for <input type="date"> */
export function toDateInput(d: Date | string | null | undefined): string | null {
  if (!d) return null;
  return toDate(d).toISOString().slice(0, 10);
}

/** "YYYY-MM-DD" -> Date (noon UTC, so time zones never shift the day) */
export function fromDateInput(s: string): Date {
  return new Date(`${s}T12:00:00.000Z`);
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 24 * 60 * 60 * 1000);
}

export function addMonths(d: Date, months: number): Date {
  const r = new Date(d.getTime());
  const day = r.getUTCDate();
  r.setUTCDate(1);
  r.setUTCMonth(r.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate();
  r.setUTCDate(Math.min(day, lastDay));
  return r;
}

/** plural(3, 'item') -> "items"; plural(1, 'item') -> "item" */
export function plural(n: number, one: string, other = `${one}s`): string {
  return n === 1 ? one : other;
}

/** "+14155550123" -> "+1 (415) 555-0123"; other formats are returned as-is */
export function formatPhone(phone: string): string {
  const m = phone.match(/^\+?1(\d{3})(\d{3})(\d{4})$/);
  return m ? `+1 (${m[1]}) ${m[2]}-${m[3]}` : phone;
}

/** Number for wa.me: digits only, 10-digit North American numbers get the "1" country code */
export function phoneForWhatsApp(phone: string | null | undefined): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  return digits.length === 10 ? `1${digits}` : digits;
}

/** Plates are stored normalized (upper case, no spaces) and displayed as-is */
export function formatPlate(plate: string): string {
  return plate;
}

export function vehicleLabel(v: { make: string; model: string; year?: number | null }): string {
  return `${v.year ? `${v.year} ` : ''}${v.make} ${v.model}`;
}
