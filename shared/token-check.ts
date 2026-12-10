/**
 * Token Check: a read-only rule over CoinGecko's Solana onchain data.
 *
 * The Worker owns the decision; the browser only renders the report. Nothing
 * here touches the network or the DOM, so both sides can import it.
 */

/** The most liquid Solana pool must hold at least this much USD. */
export const MIN_TOP_POOL_USD = 50_000;

export type TokenCheckReason = 'no_price' | 'no_pool' | 'thin_liquidity';

export interface TokenCheckToken {
  name: string | null;
  symbol: string | null;
  priceUsd: number | null;
  /** Reserve across all of the token's Solana pools, not one pair. */
  totalReserveUsd: number | null;
  decimals: number | null;
}

export interface TokenCheckPool {
  name: string;
  address: string;
  dex: string | null;
  reserveUsd: number | null;
  volume24hUsd: number | null;
}

export interface TokenCheckReport {
  mint: string;
  decision: 'accepted' | 'rejected';
  reason: TokenCheckReason | null;
  token: TokenCheckToken;
  topPool: TokenCheckPool | null;
  rule: { minTopPoolUsd: number };
  source: 'coingecko';
  checkedAt: string;
  cached: boolean;
}

/**
 * A token is accepted only when CoinGecko shows a real price **and** its top
 * Solana pool holds at least the liquidity floor. A missing figure is a
 * rejection, never an assumption.
 */
export function decideTokenCheck({
  priceUsd,
  topPoolReserveUsd,
  minPoolUsd = MIN_TOP_POOL_USD,
}: {
  priceUsd: number | null;
  topPoolReserveUsd: number | null;
  minPoolUsd?: number;
}): { decision: 'accepted' | 'rejected'; reason: TokenCheckReason | null } {
  if (priceUsd === null || !Number.isFinite(priceUsd) || priceUsd <= 0) {
    return { decision: 'rejected', reason: 'no_price' };
  }
  if (
    topPoolReserveUsd === null ||
    !Number.isFinite(topPoolReserveUsd) ||
    topPoolReserveUsd < 0
  ) {
    return { decision: 'rejected', reason: 'no_pool' };
  }
  if (topPoolReserveUsd < minPoolUsd) {
    return { decision: 'rejected', reason: 'thin_liquidity' };
  }
  return { decision: 'accepted', reason: null };
}
