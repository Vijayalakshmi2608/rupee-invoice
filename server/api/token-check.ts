import { base58Decode } from '../../shared/base58.js';
import {
  MIN_TOP_POOL_USD,
  decideTokenCheck,
} from '../../shared/token-check.js';
import type { TokenCheckReport } from '../../shared/token-check.js';
import { CoinGeckoError, getTokenCheck } from '../_lib/coingecko.js';
import type { ApiHandler } from '../_lib/handler.js';
import { errorResponse, jsonResponse } from '../_lib/json.js';

/**
 * GET /api/token-check?mint=<Solana mainnet mint>
 *
 * Read-only: price and the top Solana pool come from CoinGecko, and the server
 * applies the liquidity rule. Nothing here signs, quotes or settles a payment.
 */
export const onRequestGet: ApiHandler = async (context) => {
  const mint = new URL(context.request.url).searchParams.get('mint')?.trim() ?? '';

  if (mint === '') {
    return errorResponse(400, 'invalid_request', 'A Solana mint address is required.');
  }
  const bytes = base58Decode(mint);
  if (!bytes || bytes.length !== 32) {
    return errorResponse(
      400,
      'invalid_request',
      'That is not a Solana mint address. Paste the token’s 32-byte base58 mint.',
    );
  }

  try {
    const { token, topPool, cached } = await getTokenCheck({
      apiKey: context.env.COINGECKO_API_KEY,
      mint,
    });
    const { decision, reason } = decideTokenCheck({
      priceUsd: token.priceUsd,
      topPoolReserveUsd: topPool?.reserveUsd ?? null,
    });

    const report: TokenCheckReport = {
      mint,
      decision,
      reason,
      token,
      topPool,
      rule: { minTopPoolUsd: MIN_TOP_POOL_USD },
      source: 'coingecko',
      checkedAt: new Date().toISOString(),
      cached,
    };
    return jsonResponse(report);
  } catch (error) {
    if (error instanceof CoinGeckoError) {
      if (error.code === 'not_found') {
        return errorResponse(
          404,
          'not_found',
          'CoinGecko has no Solana mainnet token at that mint, or it has no active pool.',
        );
      }
      return errorResponse(
        error.status,
        error.code,
        error.message,
        error.retryAfterSeconds,
      );
    }
    // No upstream detail is echoed: an unexpected failure must not leak internals.
    return errorResponse(
      502,
      'upstream_error',
      'The token check failed unexpectedly. Try again shortly.',
    );
  }
};
