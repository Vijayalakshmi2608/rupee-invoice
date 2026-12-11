import { HISTORY_DAYS } from '../../shared/history.js';
import type { HistoryAsset, PriceHistory } from '../../shared/history.js';
import { CoinGeckoError, getHistory } from '../_lib/coingecko.js';
import type { ApiHandler } from '../_lib/handler.js';
import { errorResponse, jsonResponse } from '../_lib/json.js';

/**
 * GET /api/price-history?asset=SOL|USDC&days=7
 *
 * Read-only INR history from CoinGecko for the two tokens the app bills in.
 * Used by Value Since Paid and the Volatility Shield; it can never price, sign
 * or settle a bill.
 */
export const onRequestGet: ApiHandler = async (context) => {
  const url = new URL(context.request.url);
  const asset = url.searchParams.get('asset');
  const daysParam = url.searchParams.get('days');

  if (asset !== 'SOL' && asset !== 'USDC') {
    return errorResponse(
      400,
      'invalid_request',
      'Choose either SOL or USDC for the price history.',
    );
  }

  // Only whole days in the supported range, so the upstream path stays small.
  const days = daysParam === null ? HISTORY_DAYS : Number(daysParam);
  if (!Number.isInteger(days) || days < 1 || days > 30) {
    return errorResponse(
      400,
      'invalid_request',
      'days must be a whole number between 1 and 30.',
    );
  }

  try {
    const { points, cached } = await getHistory({
      apiKey: context.env.COINGECKO_API_KEY,
      asset: asset as HistoryAsset,
      days,
    });

    const history: PriceHistory = {
      asset,
      currency: 'INR',
      points,
      fetchedAt: new Date().toISOString(),
      source: 'coingecko',
    };
    return jsonResponse({ history, meta: { cached } });
  } catch (error) {
    if (error instanceof CoinGeckoError) {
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
      'The price history failed unexpectedly. Try again shortly.',
    );
  }
};
