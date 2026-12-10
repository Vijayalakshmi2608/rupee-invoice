import type { BillPayload } from '../../shared/bill';
import { HISTORY_DAYS } from '../../shared/history';
import type { HistoryAsset, PriceHistory } from '../../shared/history';
import type {
  QuoteEnvelope,
  QuoteErrorCode,
  QuoteToken,
} from '../../shared/quote';
import type { TokenCheckReport } from '../../shared/token-check';

export class ApiError extends Error {
  code: string;
  status: number;
  retryAfterSeconds?: number;

  constructor(
    code: string,
    message: string,
    status: number,
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/** Backwards-compatible name used by the quote card. */
export class QuoteRequestError extends ApiError {
  declare code: QuoteErrorCode | 'network';

  constructor(
    code: string,
    message: string,
    retryAfterSeconds?: number,
    status = 0,
  ) {
    super(code, message, status, retryAfterSeconds);
    this.name = 'QuoteRequestError';
  }
}

interface ErrorBody {
  error?: { code?: string; message?: string; retryAfterSeconds?: number };
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function errorFromResponse(response: Response, body: unknown): ApiError {
  const errorBody = body as ErrorBody | null;
  return new ApiError(
    errorBody?.error?.code ?? 'upstream_error',
    errorBody?.error?.message ?? 'The request failed. Try again.',
    response.status,
    errorBody?.error?.retryAfterSeconds,
  );
}

function isQuoteEnvelope(value: unknown): value is QuoteEnvelope {
  if (!value || typeof value !== 'object') return false;
  const envelope = value as Partial<QuoteEnvelope>;
  const quote = envelope.quote;
  if (!quote || typeof quote !== 'object') return false;
  return (
    (quote.token === 'SOL' || quote.token === 'USDC') &&
    typeof quote.paise === 'number' &&
    typeof quote.ref === 'string' &&
    Number.isFinite(quote.inrPerToken) &&
    typeof quote.tokenAmount === 'string' &&
    typeof quote.ttlSeconds === 'number' &&
    typeof quote.expiresAt === 'string' &&
    typeof quote.quotedAt === 'string' &&
    quote.source === 'coingecko'
  );
}

/**
 * Ask the server for a quote bound to one bill. The browser never computes a
 * rate, never chooses the token amount and never sets the price buffer: a real
 * bill is quoted from its signed token, and the sample bills use paise + ref.
 */
export async function fetchQuote(
  request: {
    token: QuoteToken;
    billToken?: string | null;
    paise?: number;
    ref?: string;
  },
  signal?: AbortSignal,
): Promise<QuoteEnvelope> {
  const { token } = request;
  const query = request.billToken
    ? new URLSearchParams({ token, bill: request.billToken })
    : new URLSearchParams({
        token,
        paise: String(request.paise ?? 0),
        ref: request.ref ?? '',
      });
  let response: Response;

  try {
    response = await fetch(`/api/quote?${query.toString()}`, {
      headers: { accept: 'application/json' },
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new QuoteRequestError(
      'network',
      'Could not reach the quote service. Check your connection and try again.',
    );
  }

  const body = await readJson(response);
  if (!response.ok) {
    const mapped = errorFromResponse(response, body);
    throw new QuoteRequestError(
      mapped.code,
      mapped.message,
      mapped.retryAfterSeconds,
      response.status,
    );
  }
  if (!isQuoteEnvelope(body)) {
    throw new QuoteRequestError(
      'upstream_error',
      'The quote service returned an unexpected response. Try again.',
    );
  }
  return body;
}

export interface SignedBill {
  bill: BillPayload;
  token: string;
}

export interface BillDraftForServer {
  number: string;
  client: string;
  note: string;
  items: { description: string; quantity: number; unitPaise: number }[];
  due: string;
  wallet: string;
  /** Optional price buffer in basis points; the server signs it with the bill. */
  bufferBps: number;
}

/** The server signs the bill and owns its id and Solana Pay reference. */
export async function createSignedBill(draft: BillDraftForServer): Promise<SignedBill> {
  let response: Response;
  try {
    response = await fetch('/api/bills', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(draft),
    });
  } catch {
    throw new ApiError(
      'network',
      'Could not reach the server to sign this bill. Check your connection.',
      0,
    );
  }

  const body = await readJson(response);
  if (!response.ok) throw errorFromResponse(response, body);

  const result = body as { bill?: BillPayload; token?: string } | null;
  if (!result?.bill || typeof result.token !== 'string') {
    throw new ApiError(
      'upstream_error',
      'The server did not return a signed bill. Try again.',
      response.status,
    );
  }
  return { bill: result.bill, token: result.token };
}

export async function fetchBillByToken(
  token: string,
  signal?: AbortSignal,
): Promise<BillPayload> {
  let response: Response;
  try {
    response = await fetch(`/api/bill?token=${encodeURIComponent(token)}`, {
      headers: { accept: 'application/json' },
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(
      'network',
      'Could not reach the server. Check your connection and try again.',
      0,
    );
  }

  const body = await readJson(response);
  if (!response.ok) throw errorFromResponse(response, body);
  const result = body as { bill?: BillPayload } | null;
  if (!result?.bill) {
    throw new ApiError('upstream_error', 'The bill could not be read.', response.status);
  }
  return result.bill;
}

export interface PaymentStatus {
  status: 'unpaid' | 'overdue' | 'paid' | 'exception';
  payment: {
    signature: string;
    paidAt: string;
    token: 'SOL' | 'USDC';
    tokenAmount: string;
    baseUnits: string;
    explorerUrl: string;
  } | null;
  exception: {
    code: string;
    detail: string;
    signature?: string;
  } | null;
  quote: {
    token: 'SOL' | 'USDC';
    amount: string;
    bufferBps: number;
    payablePaise: number;
    inrPerToken: number;
    quotedAt: string;
    expiresAt: string;
    expired: boolean;
  } | null;
  checkedAt: string;
}

/** The only way the app can learn that a bill was paid. */
export async function fetchPaymentStatus(
  token: string,
  quoteToken: string | null,
  signal?: AbortSignal,
): Promise<PaymentStatus> {
  const query = new URLSearchParams({ token });
  if (quoteToken) query.set('quote', quoteToken);

  let response: Response;
  try {
    response = await fetch(`/api/payments?${query.toString()}`, {
      headers: { accept: 'application/json' },
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(
      'network',
      'Could not reach the payment check. Check your connection.',
      0,
    );
  }

  const body = await readJson(response);
  if (!response.ok) throw errorFromResponse(response, body);
  const result = body as PaymentStatus | null;
  if (!result || typeof result.status !== 'string') {
    throw new ApiError('upstream_error', 'The payment check returned no status.', response.status);
  }
  return result;
}

/**
 * Read-only token check: CoinGecko price and top-pool liquidity for a Solana
 * mainnet mint, judged by the server. It can never create a payment.
 */
export async function fetchTokenCheck(
  mint: string,
  signal?: AbortSignal,
): Promise<TokenCheckReport> {
  let response: Response;
  try {
    response = await fetch(`/api/token-check?mint=${encodeURIComponent(mint)}`, {
      headers: { accept: 'application/json' },
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(
      'network',
      'Could not reach the token check. Check your connection and try again.',
      0,
    );
  }

  const body = await readJson(response);
  if (!response.ok) throw errorFromResponse(response, body);

  const report = body as TokenCheckReport | null;
  if (
    !report ||
    (report.decision !== 'accepted' && report.decision !== 'rejected') ||
    typeof report.mint !== 'string'
  ) {
    throw new ApiError(
      'upstream_error',
      'The token check returned an unexpected response. Try again.',
      response.status,
    );
  }
  return report;
}

/**
 * CoinGecko history is shared data: one cache for every screen and one in-flight
 * request per asset, so opening a receipt and the dashboard asks once.
 */
const HISTORY_TTL_MS = 60_000;

const historyCache = new Map<string, { at: number; history: PriceHistory }>();
const historyInFlight = new Map<string, Promise<PriceHistory>>();

function isPriceHistory(value: unknown): value is PriceHistory {
  if (!value || typeof value !== 'object') return false;
  const history = value as Partial<PriceHistory>;
  return (
    (history.asset === 'SOL' || history.asset === 'USDC') &&
    history.currency === 'INR' &&
    Array.isArray(history.points) &&
    history.points.length > 0 &&
    history.source === 'coingecko'
  );
}

/**
 * INR price history for SOL or USDC. Served from a 60-second cache when warm,
 * and deduplicated while a request is already in flight.
 */
export function fetchPriceHistory(
  asset: HistoryAsset,
  days: number = HISTORY_DAYS,
  signal?: AbortSignal,
): Promise<PriceHistory> {
  const key = `${asset}:${days}`;
  const cached = historyCache.get(key);
  if (cached && Date.now() - cached.at < HISTORY_TTL_MS) {
    return Promise.resolve(cached.history);
  }

  const running = historyInFlight.get(key);
  if (running) return running;

  const request = (async () => {
    let response: Response;
    try {
      response = await fetch(
        `/api/price-history?asset=${asset}&days=${days}`,
        { headers: { accept: 'application/json' }, signal },
      );
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') throw error;
      throw new ApiError(
        'network',
        'Could not reach the price history. Check your connection.',
        0,
      );
    }

    const body = await readJson(response);
    if (!response.ok) throw errorFromResponse(response, body);

    const history = (body as { history?: unknown } | null)?.history;
    if (!isPriceHistory(history)) {
      throw new ApiError(
        'upstream_error',
        'The price history returned an unexpected response.',
        response.status,
      );
    }
    historyCache.set(key, { at: Date.now(), history });
    return history;
  })();

  historyInFlight.set(key, request);
  void request
    .catch(() => {
      // A failed request is not cached; the next caller tries again.
    })
    .finally(() => {
      if (historyInFlight.get(key) === request) historyInFlight.delete(key);
    });

  return request;
}
