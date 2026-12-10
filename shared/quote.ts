/**
 * Quote shapes and maths shared by the Pages Function and the browser.
 * Nothing here touches the network or the DOM, so both sides can import it.
 */

export type QuoteToken = 'SOL' | 'USDC';

export const QUOTE_TTL_SECONDS = 120;
export const PEG_THRESHOLD = 0.01;
export const MAX_BILL_PAISE = 100_000_000_000; // ₹10 crore, a demo ceiling

// Quoted amounts round up at 6 decimals: for SOL that is about ₹0.01 of dust,
// and it keeps amounts short enough to read on a phone.
export const TOKEN_DECIMALS: Record<QuoteToken, number> = {
  SOL: 6,
  USDC: 6,
};

// On-chain precision. SOL is lamports (9), test USDC has 6 decimals.
export const CHAIN_DECIMALS: Record<QuoteToken, number> = {
  SOL: 9,
  USDC: 6,
};

export interface TokenRates {
  solInr: number;
  solUsd: number;
  usdcInr: number;
  usdcUsd: number;
  dataUpdatedAt: string | null;
}

export interface TokenPeg {
  usdPrice: number;
  /** Absolute distance from $1, as a fraction: 0.012 = 1.2% off the peg. */
  deviation: number;
  breached: boolean;
}

export interface Quote {
  token: QuoteToken;
  /** Solana Pay reference of the bill this quote belongs to. */
  ref: string;
  /** The bill total, excluding the buffer. */
  paise: number;
  /** Signed price buffer in basis points, as it appears on the bill. */
  bufferBps: number;
  /** Buffer in paise, shown as its own line. */
  bufferPaise: number;
  /** paise + bufferPaise: the INR amount the token amount is computed from. */
  payablePaise: number;
  inrTotal: number;
  inrPerToken: number;
  tokenAmount: string;
  usdPerToken: number;
  peg: TokenPeg | null;
  quotedAt: string;
  expiresAt: string;
  ttlSeconds: number;
  dataUpdatedAt: string | null;
  source: 'coingecko';
}

export interface QuoteEnvelope {
  quote: Quote;
  /**
   * HMAC-signed copy of the amount and rate. The payment request carries it so
   * verification compares the chain against what the server quoted, not against
   * anything the browser could have edited. Null only when the deployment has no
   * signing secret (payments are then refused).
   */
  quoteToken: string | null;
  meta: { cached: boolean; signing: 'ok' | 'unconfigured' };
}

/** The signed quote that travels with a payment verification request. */
export interface QuotePayload {
  v: 1;
  ref: string;
  paise: number;
  /** Buffer signed with the bill; 0 when the bill has none. */
  bufferBps: number;
  payablePaise: number;
  token: QuoteToken;
  /** Token amount as displayed, e.g. "199.053153". */
  amount: string;
  /** Exact base units the chain must show for this quote. */
  baseUnits: string;
  inrPerToken: number;
  usdPerToken: number;
  /** Issued at / expires at, epoch seconds. */
  iat: number;
  exp: number;
}

export type QuoteErrorCode =
  | 'invalid_request'
  | 'missing_key'
  | 'invalid_key'
  | 'rate_limited'
  | 'upstream_error'
  | 'upstream_timeout'
  | 'not_found';

export interface QuoteErrorBody {
  error: {
    code: QuoteErrorCode;
    message: string;
    retryAfterSeconds?: number;
  };
}

export function pegFor(usdcUsd: number): TokenPeg {
  // Six decimals keeps JSON free of float noise like 0.00043000000000004146.
  const deviation = Math.round(Math.abs(usdcUsd - 1) * 1_000_000) / 1_000_000;
  return {
    usdPrice: usdcUsd,
    deviation,
    breached: deviation > PEG_THRESHOLD,
  };
}

/**
 * Token amount for an INR total, rounded **up** at the token's smallest unit so
 * a correct payment can never be a hair short of the bill because of rounding.
 */
export function tokenAmountFor(
  inrTotal: number,
  inrPerToken: number,
  token: QuoteToken,
): string {
  if (!Number.isFinite(inrTotal) || inrTotal <= 0) {
    throw new RangeError('inrTotal must be a positive number');
  }
  if (!Number.isFinite(inrPerToken) || inrPerToken <= 0) {
    throw new RangeError('inrPerToken must be a positive number');
  }
  const decimals = TOKEN_DECIMALS[token];
  const scale = 10 ** decimals;
  const units = Math.ceil(inrTotal / inrPerToken / (1 / scale));
  const fixed = (units / scale).toFixed(decimals);
  return fixed.replace(/\.?0+$/, '') || '0';
}

/** "0.999961" + SOL → 999961000n lamports, without any float arithmetic. */
export function amountToBaseUnits(
  amount: string,
  token: QuoteToken,
): bigint {
  const decimals = CHAIN_DECIMALS[token];
  const match = /^(\d+)(?:\.(\d{0,12}))?$/.exec(amount.trim());
  if (!match) throw new RangeError(`Not a token amount: ${amount}`);
  const whole = match[1] as string;
  const fraction = (match[2] ?? '').padEnd(decimals, '0').slice(0, decimals);
  return BigInt(whole) * 10n ** BigInt(decimals) + BigInt(fraction || '0');
}

/** 999961000n lamports + SOL → "0.999961". */
export function baseUnitsToAmount(
  baseUnits: bigint,
  token: QuoteToken,
): string {
  const decimals = CHAIN_DECIMALS[token];
  const scale = 10n ** BigInt(decimals);
  const whole = baseUnits / scale;
  const fraction = (baseUnits % scale).toString().padStart(decimals, '0');
  const trimmed = fraction.replace(/0+$/, '');
  return trimmed ? `${whole}.${trimmed}` : whole.toString();
}

export function readQuotePayload(
  payload: Record<string, unknown>,
): QuotePayload | null {
  const token = payload.token;
  if (payload.v !== 1) return null;
  if (token !== 'SOL' && token !== 'USDC') return null;
  if (typeof payload.ref !== 'string' || payload.ref.length === 0) return null;
  if (typeof payload.paise !== 'number' || !Number.isSafeInteger(payload.paise)) {
    return null;
  }
  if (typeof payload.amount !== 'string' || payload.amount === '') return null;
  if (typeof payload.baseUnits !== 'string' || !/^\d+$/.test(payload.baseUnits)) {
    return null;
  }
  if (typeof payload.inrPerToken !== 'number' || payload.inrPerToken <= 0) return null;
  if (typeof payload.iat !== 'number' || typeof payload.exp !== 'number') return null;
  const bufferBps = payload.bufferBps === undefined ? 0 : Number(payload.bufferBps);
  if (!Number.isInteger(bufferBps) || bufferBps < 0 || bufferBps > 300) return null;
  return {
    v: 1,
    ref: payload.ref,
    paise: payload.paise,
    bufferBps,
    payablePaise:
      typeof payload.payablePaise === 'number' && payload.payablePaise >= payload.paise
        ? payload.payablePaise
        : payload.paise,
    token,
    amount: payload.amount,
    baseUnits: payload.baseUnits,
    inrPerToken: payload.inrPerToken,
    usdPerToken: Number(payload.usdPerToken) || 0,
    iat: payload.iat,
    exp: payload.exp,
  };
}

export function computeQuote({
  paise,
  bufferBps = 0,
  token,
  rates,
  ref,
  now = new Date(),
}: {
  paise: number;
  bufferBps?: number;
  token: QuoteToken;
  rates: TokenRates;
  ref: string;
  now?: Date;
}): Quote {
  const safeBuffer = Number.isInteger(bufferBps) && bufferBps > 0 ? bufferBps : 0;
  const bufferPaise = safeBuffer === 0 ? 0 : Math.round((paise * safeBuffer) / 10_000);
  // The buffer is part of the quoted amount, so it must clear the same
  // minimum the rest of the bill does.
  const payablePaise = paise + bufferPaise;
  const inrTotal = paise / 100;
  const inrPerToken = token === 'SOL' ? rates.solInr : rates.usdcInr;
  const usdPerToken = token === 'SOL' ? rates.solUsd : rates.usdcUsd;

  const quotedAt = now.toISOString();
  return {
    token,
    ref,
    paise,
    bufferBps: safeBuffer,
    bufferPaise,
    payablePaise,
    inrTotal,
    inrPerToken,
    tokenAmount: tokenAmountFor(payablePaise / 100, inrPerToken, token),
    usdPerToken,
    peg: token === 'USDC' ? pegFor(rates.usdcUsd) : null,
    quotedAt,
    expiresAt: new Date(now.getTime() + QUOTE_TTL_SECONDS * 1000).toISOString(),
    ttlSeconds: QUOTE_TTL_SECONDS,
    dataUpdatedAt: rates.dataUpdatedAt,
    source: 'coingecko',
  };
}
