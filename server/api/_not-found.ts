import type { ApiHandler } from '../_lib/handler.js';
import { errorResponse } from '../_lib/json.js';

/**
 * Unknown /api paths must answer as JSON, never as the SPA's HTML shell, and
 * must never reach an upstream service.
 */
export const onRequest: ApiHandler = async () =>
  errorResponse(
    404,
    'not_found',
    'This API route does not exist. API endpoints live under /api (quote, bills, bill, payments, token-check, price-history).',
  );
