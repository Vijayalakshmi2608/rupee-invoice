import { describe, expect, it } from 'vitest';
import {
  addDaysISO,
  formatINR,
  formatTokenAmount,
  isPastDue,
  parseRupeesToPaise,
  sumPaise,
  todayISO,
} from '../money';

describe('Indian rupee formatting', () => {
  it('groups digits in the Indian style', () => {
    expect(formatINR(12_500_000)).toBe('₹1,25,000');
    expect(formatINR(1_850_000)).toBe('₹18,500');
    expect(formatINR(100)).toBe('₹1');
    expect(formatINR(0)).toBe('₹0');
  });

  it('keeps paise when the amount is not a whole rupee', () => {
    expect(formatINR(1_234_567)).toBe('₹12,345.67');
  });

  it('never renders NaN or Infinity as money', () => {
    expect(formatINR(Number.NaN)).toBe('₹0');
    expect(formatINR(Number.POSITIVE_INFINITY)).toBe('₹0');
  });
});

describe('parsing rupee input', () => {
  it('accepts Indian grouping, the symbol and decimals', () => {
    expect(parseRupeesToPaise('1,25,000')).toBe(12_500_000);
    expect(parseRupeesToPaise('₹1,25,000.50')).toBe(12_500_050);
    expect(parseRupeesToPaise('1250.5')).toBe(125_050);
    expect(parseRupeesToPaise('0')).toBe(0);
  });

  it('rejects anything it cannot represent exactly', () => {
    expect(parseRupeesToPaise('')).toBeNull();
    expect(parseRupeesToPaise('12.345')).toBeNull();
    expect(parseRupeesToPaise('-50')).toBeNull();
    expect(parseRupeesToPaise('1e5')).toBeNull();
    expect(parseRupeesToPaise('abc')).toBeNull();
  });

  it('round-trips a formatted amount', () => {
    const value = 12_500_050;
    expect(parseRupeesToPaise(formatINR(value))).toBe(value);
  });
});

describe('token amounts', () => {
  it('trims meaningless trailing zeros', () => {
    expect(formatTokenAmount(0.0125)).toBe('0.0125');
    expect(formatTokenAmount(1)).toBe('1');
    expect(formatTokenAmount(1.0)).toBe('1');
  });
});

describe('dates', () => {
  it('compares due dates as calendar days', () => {
    const now = new Date(2026, 11, 6, 10, 0, 0);
    expect(isPastDue(todayISO(now), now)).toBe(false);
    expect(isPastDue('2026-12-01', now)).toBe(true);
    expect(isPastDue('2026-12-20', now)).toBe(false);
  });

  it('adds days without drifting across month ends', () => {
    const now = new Date(2026, 11, 25, 12, 0, 0);
    expect(addDaysISO(10, now)).toBe('2027-01-04');
  });
});

describe('totals', () => {
  it('sums integer paise', () => {
    expect(sumPaise([100, 250, 1])).toBe(351);
    expect(sumPaise([])).toBe(0);
  });
});
