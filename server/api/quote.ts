import {
  amountToBaseUnits,
  computeQuote,
  MAX_BILL_PAISE,
  QUOTE_TTL_SECONDS,
} from '../../shared/quote.js';
import type { QuotePayload, QuoteToken } from '../../shared/quote.js';
import { base58Decode } from '../../shared/base58.js';
import { CoinGeckoError, getRates } from '../_lib/coingecko.js';
import type { ApiHandler } from '../_lib/handler.js';
import { errorResponse, jsonResponse } from '../_lib/json.js';
import {
  SigningNotConfiguredError,
  signQuote,
  signingSecret,
  verifyBill,
} from '../_lib/signing.js';

/**
 * GET /api/quote?bill=<signed bill token>&token=USDC
 * GET /api/quote?paise=1850000&token=USDC&ref=<reference>   (sample bills)
 *
 * The only rate endpoint. The browser sends an amount in paise and a token; the
 * server decides the rate, the token amount, the peg check and the expiry.
 *
 * A real bill is quoted **from its signed token**, so the optional price buffer
 * (and the amount) can only be what the server signed. The `paise`/`ref` form
 * exists for the labelled sample bills, which have no signature and no buffer.
 */
export const onRequestGet: ApiHandler = async (context) => {
  const url = new URL(context.request.url);
  const tokenParam = url.searchParams.get('token');
  const paiseParam = url.searchParams.get('paise');
  const refParam = url.searchParams.get('ref');
  const billParam = url.searchParams.get('bill');

  if (tokenParam !== 'SOL' && tokenParam !== 'USDC') {
    return errorResponse(
      400,
      'invalid_request',
      'Choose either SOL or USDC for the quote.',
    );
  }

  let paise: number;
  let ref: string;
  let bufferBps = 0;

  if (billParam) {
    let secret: string;
    try {
      secret = signingSecret(context.env);
    } catch (error) {
      if (error instanceof SigningNotConfiguredError) {
        return errorResponse(503, 'signing_not_configured', error.message);
      }
      throw error;
    }

    const bill = await verifyBill(secret, billParam);
    if (!bill) {
      return errorResponse(
        400,
        'invalid_signature',
        'This bill link is not valid. Ask the freelancer for a fresh link.',
      );
    }
    paise = bill.paise;
    ref = bill.ref;
    bufferBps = bill.bufferBps;
  } else {
    if (!paiseParam || !/^\d{1,12}$/.test(paiseParam)) {
      return errorResponse(
        400,
        'invalid_request',
        'paise must be a whole number of paise, for example 1850000.',
      );
    }

    paise = Number(paiseParam);
    if (!Number.isSafeInteger(paise) || paise <= 0) {
      return errorResponse(
        400,
        'invalid_request',
        'The bill amount must be greater than zero.',
      );
    }

    // A quote is always tied to the bill's reference, so it cannot be reused for
    // another bill or another amount.
    if (!refParam || base58Decode(refParam)?.length !== 32) {
      return errorResponse(
        400,
        'invalid_request',
        'ref must be the bill’s Solana Pay reference.',
      );
    }
    ref = refParam;
  }

  if (paise > MAX_BILL_PAISE) {
    return errorResponse(
      400,
      'invalid_request',
      'That amount is above this demo’s ₹10 crore ceiling.',
    );
  }

  const token = tokenParam as QuoteToken;

  try {
    const { rates, cached } = await getRates({
      apiKey: context.env.COINGECKO_API_KEY,
    });
    const quote = computeQuote({ paise, bufferBps, token, rates, ref });

    const issuedAt = Math.floor(new Date(quote.quotedAt).getTime() / 1000);
    const payload: QuotePayload = {
      v: 1,
      ref: quote.ref,
      paise: quote.paise,
      bufferBps: quote.bufferBps,
      payablePaise: quote.payablePaise,
      token: quote.token,
      amount: quote.tokenAmount,
      baseUnits: amountToBaseUnits(quote.tokenAmount, quote.token).toString(),
      inrPerToken: quote.inrPerToken,
      usdPerToken: quote.usdPerToken,
      iat: issuedAt,
      exp: issuedAt + QUOTE_TTL_SECONDS,
    };

    let quoteToken: string | null = null;
    let signing: 'ok' | 'unconfigured' = 'unconfigured';
    try {
      quoteToken = await signQuote(signingSecret(context.env), payload);
      signing = 'ok';
    } catch (error) {
      if (!(error instanceof SigningNotConfiguredError)) throw error;
      // The rate is still useful for display, but payments will be refused
      // until the deployment has a signing secret.
    }

    return jsonResponse({ quote, quoteToken, meta: { cached, signing } });
  } catch (error) {
    if (error instanceof CoinGeckoError) {
      return errorResponse(
        error.status,
        error.code,
        error.message,
        error.retryAfterSeconds,
      );
    }
    // No error detail is echoed: an unexpected failure must not leak internals.
    return errorResponse(
      502,
      'upstream_error',
      'The rate service failed unexpectedly. Try again shortly.',
    );
  }
};
