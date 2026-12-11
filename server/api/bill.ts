import type { ApiHandler } from '../_lib/handler.js';
import { errorResponse, jsonResponse } from '../_lib/json.js';
import { SigningNotConfiguredError, signingSecret, verifyBill } from '../_lib/signing.js';

/**
 * GET /api/bill?token=…
 *
 * A pay page renders only what this endpoint returns. A tampered token — one
 * byte changed in the payload or the signature — is rejected here, before any
 * client name or amount exists in the browser.
 */
export const onRequestGet: ApiHandler = async (context) => {
  const token = new URL(context.request.url).searchParams.get('token');
  if (!token) {
    return errorResponse(400, 'invalid_request', 'A bill token is required.');
  }

  let secret: string;
  try {
    secret = signingSecret(context.env);
  } catch (error) {
    if (error instanceof SigningNotConfiguredError) {
      return errorResponse(503, 'signing_not_configured', error.message);
    }
    throw error;
  }

  const bill = await verifyBill(secret, token);
  if (!bill) {
    return errorResponse(
      400,
      'invalid_signature',
      'This bill link is not valid. Ask the freelancer for a fresh link.',
    );
  }

  return jsonResponse({ bill });
};
