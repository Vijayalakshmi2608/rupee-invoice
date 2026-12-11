import { ChainUnavailableError, SolanaChainReader, decidePayment } from '../_lib/chain.js';
import type { ApiHandler } from '../_lib/handler.js';
import { errorResponse, jsonResponse } from '../_lib/json.js';
import {
  SigningNotConfiguredError,
  signingSecret,
  verifyBill,
  verifyQuote,
} from '../_lib/signing.js';

/**
 * GET /api/payments?token=<bill token>&quote=<signed quote>
 *
 * The only endpoint that can say a bill is paid. It reads devnet for the bill's
 * reference, compares the transfer against the *signed* quote, and returns
 * Paid, Unpaid, Overdue or an exception. Nothing the browser sends decides the
 * outcome; a missing or tampered quote can only make the result stricter.
 */
export const onRequestGet: ApiHandler = async (context) => {
  const url = new URL(context.request.url);
  const token = url.searchParams.get('token');
  const quoteToken = url.searchParams.get('quote');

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

  let quote = null;
  if (quoteToken) {
    quote = await verifyQuote(secret, quoteToken);
    if (!quote) {
      // A tampered quote is an error, never a reason to fall back to a rate the
      // browser chose.
      return errorResponse(
        400,
        'invalid_quote',
        'The quote could not be verified. Refresh the rate and try again.',
      );
    }
    if (
      quote.ref !== bill.ref ||
      quote.paise !== bill.paise ||
      quote.bufferBps !== bill.bufferBps
    ) {
      return errorResponse(
        400,
        'quote_mismatch',
        'That quote belongs to a different bill. Refresh the rate on this bill.',
      );
    }
  }

  const reader = new SolanaChainReader(context.env.SOLANA_RPC_URL);
  let transfers;
  try {
    transfers = await reader.transfersForReference(bill.ref, bill.wallet);
  } catch (error) {
    if (error instanceof ChainUnavailableError) {
      if (error.reason === 'blocked') {
        // Some RPC hosts reject a hosting provider's egress. The fix is a
        // provider RPC URL, not a retry.
        return errorResponse(
          502,
          'chain_blocked',
          'The devnet RPC refused requests from this server. Set SOLANA_RPC_URL to a devnet endpoint that allows server requests.',
        );
      }
      return errorResponse(
        502,
        'chain_unavailable',
        'Solana devnet did not answer. Try again in a moment.',
      );
    }
    return errorResponse(
      502,
      'chain_unavailable',
      'The devnet RPC could not be read. Try again in a moment.',
    );
  }

  // Only transactions that actually mention this bill's reference count.
  const relevant = transfers.filter((transfer) => transfer.referencePresent);

  const decision = decidePayment({
    transfers: relevant,
    quote: quote
      ? {
          token: quote.token,
          baseUnits: BigInt(quote.baseUnits),
          amount: quote.amount,
        }
      : null,
    wallet: bill.wallet,
    dueDate: bill.due,
  });

  const overdue =
    decision.status === 'unpaid' &&
    new Date(`${bill.due}T23:59:59.999Z`).getTime() < Date.now();

  return jsonResponse({
    status: overdue ? 'overdue' : decision.status,
    bill,
    payment: decision.payment,
    exception: decision.exception,
    quote:         quote
      ? {
          token: quote.token,
          amount: quote.amount,
          baseUnits: quote.baseUnits,
          bufferBps: quote.bufferBps,
          payablePaise: quote.payablePaise,
          inrPerToken: quote.inrPerToken,
          quotedAt: new Date(quote.iat * 1000).toISOString(),
          expiresAt: new Date(quote.exp * 1000).toISOString(),
          expired: quote.exp * 1000 < Date.now(),
        }
      : null,
    checkedAt: new Date().toISOString(),
  });
};
