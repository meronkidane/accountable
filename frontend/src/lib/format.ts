// Money, percentages, counts, dates and times, as spec 3.7 shows them.
import { differenceInCalendarDays, format, isValid, parseISO } from 'date-fns';

const moneyFormat = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});
const countFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** $12,500. Money always carries its currency. */
export function money(value: number): string {
  return moneyFormat.format(Math.round(value));
}

/** $40K, $1.2M: for chart axes only. */
export function shortMoney(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  const trim = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, ''));
  if (abs >= 1_000_000) return `${sign}$${trim(Math.round(abs / 100_000) / 10)}M`;
  if (abs >= 1_000) return `${sign}$${trim(Math.round(abs / 100) / 10)}K`;
  return `${sign}$${abs}`;
}

export function percent(value: number): string {
  return `${Math.round(value)}%`;
}

export function count(value: number): string {
  return countFormat.format(value);
}

/** A calendar date, such as 2026-12-03, as a local date. */
export function parseDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function toDay(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

function asDate(value: string | Date): Date {
  if (value instanceof Date) return value;
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? parseDay(value) : parseISO(value);
}

/** Dec 3, 2026 */
export function date(value: string | Date): string {
  const d = asDate(value);
  return isValid(d) ? format(d, 'MMM d, yyyy') : '';
}

/** Dec 3, without the year */
export function shortDate(value: string | Date): string {
  return format(asDate(value), 'MMM d');
}

/** 3:15 PM */
export function time(value: string | Date): string {
  return format(asDate(value), 'h:mm a');
}

/** Dec 3, 2026 at 3:15 PM */
export function dateTime(value: string | Date): string {
  return `${date(value)} at ${time(value)}`;
}

/** "Just now", "25 minutes ago", "3 hours ago", "Yesterday at 3:15 PM", then the date. */
export function relative(value: string | Date, now: Date = new Date()): string {
  const d = asDate(value);
  const minutes = Math.floor((now.getTime() - d.getTime()) / 60_000);
  const days = differenceInCalendarDays(now, d);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return minutes === 1 ? '1 minute ago' : `${minutes} minutes ago`;
  if (days === 0) {
    const hours = Math.floor(minutes / 60);
    return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
  }
  if (days === 1) return `Yesterday at ${time(d)}`;
  if (d.getFullYear() === now.getFullYear()) return `${shortDate(d)} at ${time(d)}`;
  return date(d);
}

/** Thursday, December 3 */
export function longDay(value: string | Date): string {
  return format(asDate(value), 'EEEE, MMMM d');
}

/** Jan, Feb, ... */
export function monthName(value: string | Date, style: 'short' | 'long' = 'short'): string {
  return format(asDate(value), style === 'short' ? 'MMM' : 'MMMM');
}
