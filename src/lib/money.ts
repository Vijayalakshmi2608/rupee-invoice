/**
 * Indian number formatting. All money in this app is stored as integer paise so
 * that no arithmetic ever happens on a float rupee value.
 */

const inrFormatters = new Map<string, Intl.NumberFormat>();

function inrFormatter(fractionDigits: number): Intl.NumberFormat {
  const key = String(fractionDigits);
  const cached = inrFormatters.get(key);
  if (cached) return cached;
  const formatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
  inrFormatters.set(key, formatter);
  return formatter;
}

/** ₹1,25,000 — Indian grouping, no decimals for whole rupees. */
export function formatINR(paise: number): string {
  const safe = Number.isFinite(paise) ? Math.round(paise) : 0;
  const needsPaise = safe % 100 !== 0;
  return inrFormatter(needsPaise ? 2 : 0).format(safe / 100);
}

/** 125000 → "1,25,000" (no symbol), for inputs and dense tables. */
export function formatRupeesPlain(paise: number): string {
  const needsPaise = Math.round(paise) % 100 !== 0;
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: needsPaise ? 2 : 0,
    maximumFractionDigits: needsPaise ? 2 : 0,
  }).format(paise / 100);
}

/** Parse "₹1,25,000.50", "125000", "1250.5" into paise. Returns null when invalid. */
export function parseRupeesToPaise(input: string): number | null {
  const cleaned = input.replace(/[₹,\s]/g, '');
  if (cleaned === '' || !/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const [whole, fraction = ''] = cleaned.split('.');
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(paise) || paise < 0) return null;
  return paise;
}

/** 150 basis points → "1.5%". Trailing zeros are trimmed. */
export function formatBpsPercent(bps: number): string {
  if (!Number.isFinite(bps)) return '0%';
  return `${(bps / 100).toFixed(2).replace(/\.?0+$/, '')}%`;
}

export function sumPaise(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/** Token amounts keep the precision the quote was made with, trailing zeros trimmed. */
export function formatTokenAmount(amount: number, maxDecimals = 6): string {
  if (!Number.isFinite(amount)) return '0';
  const fixed = amount.toFixed(maxDecimals);
  return fixed.replace(/\.?0+$/, '') || '0';
}

/** Developer-facing date on bills: "12 Dec 2026". */
export function formatDate(iso: string, locale = 'en-IN'): string {
  const date = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function todayISO(now: Date = new Date()): string {
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function addDaysISO(days: number, from: Date = new Date()): string {
  const date = new Date(from.getTime());
  date.setDate(date.getDate() + days);
  return todayISO(date);
}

export function isPastDue(dueDate: string, now: Date = new Date()): boolean {
  return dueDate < todayISO(now);
}
