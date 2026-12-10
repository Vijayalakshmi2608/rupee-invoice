import { describe, expect, it } from 'vitest';
import {
  MIN_TOP_POOL_USD,
  decideTokenCheck,
} from '../../shared/token-check';

describe('token acceptance rule', () => {
  it('accepts a priced token at exactly the $50,000 floor', () => {
    expect(
      decideTokenCheck({ priceUsd: 1.2, topPoolReserveUsd: 50_000 }),
    ).toEqual({ decision: 'accepted', reason: null });
    expect(MIN_TOP_POOL_USD).toBe(50_000);
  });

  it('accepts a token above the floor', () => {
    expect(
      decideTokenCheck({ priceUsd: 0.003, topPoolReserveUsd: 1_500_000 }).decision,
    ).toBe('accepted');
  });

  it('rejects thin liquidity', () => {
    expect(
      decideTokenCheck({ priceUsd: 1.2, topPoolReserveUsd: 49_999.99 }),
    ).toEqual({ decision: 'rejected', reason: 'thin_liquidity' });
  });

  it('rejects before liquidity is considered when there is no price', () => {
    for (const priceUsd of [null, 0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(
        decideTokenCheck({ priceUsd, topPoolReserveUsd: 1_000_000 }),
      ).toEqual({ decision: 'rejected', reason: 'no_price' });
    }
  });

  it('rejects when the top pool has no reserve figure', () => {
    for (const topPoolReserveUsd of [null, Number.NaN, -1]) {
      expect(decideTokenCheck({ priceUsd: 1, topPoolReserveUsd })).toEqual({
        decision: 'rejected',
        reason: 'no_pool',
      });
    }
  });

  it('honours a different floor when one is supplied', () => {
    expect(
      decideTokenCheck({ priceUsd: 1, topPoolReserveUsd: 5_000, minPoolUsd: 1_000 })
        .decision,
    ).toBe('accepted');
    expect(
      decideTokenCheck({ priceUsd: 1, topPoolReserveUsd: 5_000, minPoolUsd: 10_000 })
        .reason,
    ).toBe('thin_liquidity');
  });
});
