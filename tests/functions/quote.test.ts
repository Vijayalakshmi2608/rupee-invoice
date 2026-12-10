import { describe, expect, it } from 'vitest';
import {
  PEG_THRESHOLD,
  QUOTE_TTL_SECONDS,
  amountToBaseUnits,
  baseUnitsToAmount,
  computeQuote,
  pegFor,
  tokenAmountFor,
} from '../../shared/quote';
import type { TokenRates } from '../../shared/quote';

const RATES: TokenRates = {
  solInr: 12_500,
  solUsd: 145,
  usdcInr: 86.04,
  usdcUsd: 1.0002,
  dataUpdatedAt: '2026-12-06T04:00:00.000Z',
};

describe('token amount maths', () => {
  it('rounds up so a correct payment is never short', () => {
    const inrTotal = 18_500;
    const amount = tokenAmountFor(inrTotal, RATES.usdcInr, 'USDC');
    const paid = Number(amount) * RATES.usdcInr;
    expect(paid).toBeGreaterThanOrEqual(inrTotal);
    // Never rounds up by more than one smallest unit of the token.
    expect(paid - inrTotal).toBeLessThan(RATES.usdcInr / 1_000_000 + 1e-9);
  });

  it('keeps the token decimals and trims padding', () => {
    expect(tokenAmountFor(86, 86, 'USDC')).toBe('1');
    expect(tokenAmountFor(43, 86, 'USDC')).toBe('0.5');
    expect(tokenAmountFor(12_500, 12_500, 'SOL')).toBe('1');
  });

  it('refuses rates that cannot produce a quote', () => {
    expect(() => tokenAmountFor(100, 0, 'USDC')).toThrow(RangeError);
    expect(() => tokenAmountFor(0, 86, 'USDC')).toThrow(RangeError);
    expect(() => tokenAmountFor(100, Number.NaN, 'USDC')).toThrow(RangeError);
  });
});

describe('peg guard', () => {
  it('does not breach at $1 or within one percent', () => {
    expect(pegFor(1).breached).toBe(false);
    expect(pegFor(0.995).breached).toBe(false);
    expect(pegFor(1.009).breached).toBe(false);
    expect(pegFor(0.995).deviation).toBeCloseTo(0.005, 6);
  });

  it('breaches beyond one percent in either direction', () => {
    expect(pegFor(0.98).breached).toBe(true);
    expect(pegFor(1.02).breached).toBe(true);
    expect(PEG_THRESHOLD).toBe(0.01);
  });
});

describe('computeQuote', () => {
  const now = new Date('2026-12-06T10:00:00.000Z');

  const ref = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';

  it('quotes USDC at the CoinGecko INR rate with a peg reading', () => {
    const quote = computeQuote({
      paise: 1_850_000,
      token: 'USDC',
      rates: RATES,
      ref,
      now,
    });
    expect(quote.inrTotal).toBe(18_500);
    expect(quote.inrPerToken).toBe(86.04);
    expect(Number(quote.tokenAmount)).toBeGreaterThan(214);
    expect(quote.peg?.usdPrice).toBe(1.0002);
    expect(quote.peg?.breached).toBe(false);
    expect(quote.source).toBe('coingecko');
  });

  it('quotes SOL without a peg reading', () => {
    const quote = computeQuote({
      paise: 1_850_000,
      token: 'SOL',
      rates: RATES,
      ref,
      now,
    });
    expect(quote.inrPerToken).toBe(12_500);
    expect(quote.peg).toBeNull();
    expect(quote.tokenAmount).toBe('1.48');
  });

  it('expires two minutes after the quote', () => {
    const quote = computeQuote({
      paise: 100_000,
      token: 'SOL',
      rates: RATES,
      ref,
      now,
    });
    expect(quote.ttlSeconds).toBe(QUOTE_TTL_SECONDS);
    expect(new Date(quote.expiresAt).getTime() - new Date(quote.quotedAt).getTime()).toBe(
      QUOTE_TTL_SECONDS * 1000,
    );
    expect(quote.dataUpdatedAt).toBe(RATES.dataUpdatedAt);
    expect(quote.ref).toBe(ref);
  });
});

describe('base units', () => {
  it('converts a quoted amount to chain units without floats', () => {
    expect(amountToBaseUnits('1', 'USDC')).toBe(1_000_000n);
    expect(amountToBaseUnits('199.053153', 'USDC')).toBe(199_053_153n);
    expect(amountToBaseUnits('0.999961', 'SOL')).toBe(999_961_000n);
    expect(amountToBaseUnits('2', 'SOL')).toBe(2_000_000_000n);
  });

  it('turns chain units back into a readable amount', () => {
    expect(baseUnitsToAmount(1_000_000n, 'USDC')).toBe('1');
    expect(baseUnitsToAmount(199_053_153n, 'USDC')).toBe('199.053153');
    expect(baseUnitsToAmount(999_961_000n, 'SOL')).toBe('0.999961');
  });

  it('refuses amounts it cannot represent exactly', () => {
    expect(() => amountToBaseUnits('1.2.3', 'USDC')).toThrow(RangeError);
    expect(() => amountToBaseUnits('-1', 'USDC')).toThrow(RangeError);
    expect(() => amountToBaseUnits('', 'SOL')).toThrow(RangeError);
  });
});
