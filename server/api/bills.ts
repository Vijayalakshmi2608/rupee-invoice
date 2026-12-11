import { parseBillDraft } from '../../shared/bill.js';
import type { BillPayload } from '../../shared/bill.js';
import { randomBase58 } from '../../shared/base58.js';
import { validateWalletAddress, walletErrorMessage } from '../../shared/wallet.js';
import type { ApiHandler } from '../_lib/handler.js';
import { errorResponse, jsonResponse } from '../_lib/json.js';
import { SigningNotConfiguredError, signBill, signingSecret } from '../_lib/signing.js';

const MAX_BODY_BYTES = 20_000;

/**
 * POST /api/bills
 *
 * The server owns the bill's id, its Solana Pay reference and its signature.
 * The browser only supplies what the freelancer typed.
 */
export const onRequestPost: ApiHandler = async (context) => {
  let secret: string;
  try {
    secret = signingSecret(context.env);
  } catch (error) {
    if (error instanceof SigningNotConfiguredError) {
      return errorResponse(503, 'signing_not_configured', error.message);
    }
    throw error;
  }

  const contentType = context.request.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    return errorResponse(415, 'invalid_request', 'Send the bill as JSON.');
  }

  const raw = await context.request.text();
  if (raw.length > MAX_BODY_BYTES) {
    return errorResponse(413, 'invalid_request', 'That bill is too large.');
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return errorResponse(400, 'invalid_request', 'The bill is not valid JSON.');
  }

  const parsed = parseBillDraft(body);
  if ('error' in parsed) {
    return errorResponse(400, 'invalid_bill', parsed.error);
  }

  const wallet = validateWalletAddress(parsed.bill.wallet);
  if (!wallet.ok) {
    return errorResponse(400, 'invalid_wallet', walletErrorMessage[wallet.reason]);
  }

  if (!/^RI-\d{2}-\d{3}$/.test(parsed.bill.number)) {
    return errorResponse(
      400,
      'invalid_bill',
      'The bill number must look like RI-26-001.',
    );
  }

  const bill: BillPayload = {
    ...parsed.bill,
    id: crypto.randomUUID(),
    wallet: wallet.address,
    ref: randomBase58(),
    iat: Math.floor(Date.now() / 1000),
  };

  const token = await signBill(secret, bill);
  return jsonResponse({ bill, token }, { status: 201 });
};
