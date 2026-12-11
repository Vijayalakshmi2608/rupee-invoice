import { HISTORY_DAYS, parseMarketChart } from '../../shared/history.js';
import type { HistoryAsset, PricePoint } from '../../shared/history.js';
import type { QuoteErrorCode, TokenRates } from '../../shared/quote.js';
import type { TokenCheckPool, TokenCheckToken } from '../../shared/token-check.js';

/**
 * The only CoinGecko client the app has.
 *
 * - Requests go to exactly one host and to allowlisted paths. A path outside
 *   the list throws before any network call, so the proxy cannot be turned into
 *   an open relay for the API key.
 * - Responses are cached for 60 seconds in a per-process map, so repeated
 *   renders across screens share one upstream call.
 * - Upstream failures become small typed errors. The API key is only ever read
 *   from the binding and sent as a header; it is never logged or returned.
 */

const API_ORIGIN = 'https://pro-api.coingecko.com/api/v3';
const CACHE_TTL_SECONDS = 60;
const REQUEST_TIMEOUT_MS = 5_000;

/** Paths the app is allowed to call, with the only query params it may send. */
const ALLOWED_PATHS: Record<string, ReadonlySet<string>> = {
  '/simple/price': new Set(['ids', 'vs_currencies', 'include_last_updated_at']),
  // INR price history for the two assets the app bills in. The coin id is
  // validated below, so this cannot be widened to an arbitrary coin.
  '/coins/:id/market_chart': new Set(['vs_currency', 'days']),
  // Solana onchain token data including its top pools. The dynamic segments
  // below are validated, so this cannot be widened to another network.
  '/onchain/networks/:network/tokens/:address': new Set(['include']),
};

/** Dynamic path segments the allowlist accepts, and nothing else. */
const PATH_SEGMENTS: Record<string, (value: string) => boolean> = {
  network: (value) => value === 'solana',
  address: (value) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value),
  id: (value) => value === 'solana' || value === 'usd-coin',
};

/** CoinGecko coin ids behind the two billing tokens. */
export const COIN_IDS = { SOL: 'solana', USDC: 'usd-coin' } as const;

export class PathNotAllowedError extends Error {
  constructor(path: string) {
    super(`CoinGecko path is not allowlisted: ${path}`);
    this.name = 'PathNotAllowedError';
  }
}

export class CoinGeckoError extends Error {
  code: QuoteErrorCode;
  status: number;
  retryAfterSeconds?: number;

  constructor(
    code: QuoteErrorCode,
    status: number,
    message: string,
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'CoinGeckoError';
    this.code = code;
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function buildUpstreamUrl(
  path: string,
  params: Record<string, string | undefined>,
): string {
  const allowed = allowedParamsFor(path);
  if (!allowed) throw new PathNotAllowedError(path);

  const url = new URL(`${API_ORIGIN}${path}`);
  for (const [key, value] of Object.entries(params)) {
    // Unknown parameters are dropped rather than forwarded.
    if (!allowed.has(key) || value === undefined) continue;
    url.searchParams.set(key, value);
  }
  return url.toString();
}

/** Exact match first, then an allowlisted template with validated segments. */
function allowedParamsFor(path: string): ReadonlySet<string> | null {
  const exact = ALLOWED_PATHS[path];
  if (exact) return exact;

  const actual = path.split('/');
  for (const [template, allowed] of Object.entries(ALLOWED_PATHS)) {
    const expected = template.split('/');
    if (expected.length !== actual.length) continue;
    const matches = expected.every((segment, index) => {
      const value = actual[index] ?? '';
      if (!segment.startsWith(':')) return segment === value;
      const check = PATH_SEGMENTS[segment.slice(1)];
      return check ? check(value) : false;
    });
    if (matches) return allowed;
  }
  return null;
}

const RATE_PARAMS = {
  ids: 'solana,usd-coin',
  vs_currencies: 'inr,usd',
  include_last_updated_at: 'true',
} as const;

interface MemoryEntry {
  expiresAt: number;
  body: unknown;
}

const memoryCache = new Map<string, MemoryEntry>();

/** Test helper: forget cached rates. */
export function resetRateCache(): void {
  memoryCache.clear();
}

type Fetcher = typeof fetch;

async function fetchWithTimeout(
  url: string,
  apiKey: string,
  fetcher: Fetcher,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetcher(url, {
      method: 'GET',
      headers: {
        accept: 'application/json',
        'x-cg-pro-api-key': apiKey,
      },
      signal: controller.signal,
    });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new CoinGeckoError(
        'upstream_timeout',
        504,
        'CoinGecko did not answer in time. Try the quote again in a moment.',
      );
    }
    throw new CoinGeckoError(
      'upstream_error',
      502,
      'Could not reach CoinGecko. Check the connection and try again.',
    );
  } finally {
    clearTimeout(timer);
  }
}

function parseRates(body: unknown): TokenRates {
  const record = body as Record<string, unknown> | null;
  const sol = record?.['solana'] as Record<string, unknown> | undefined;
  const usdc = record?.['usd-coin'] as Record<string, unknown> | undefined;

  const solInr = Number(sol?.['inr']);
  const solUsd = Number(sol?.['usd']);
  const usdcInr = Number(usdc?.['inr']);
  const usdcUsd = Number(usdc?.['usd']);

  const valid = [solInr, solUsd, usdcInr, usdcUsd].every(
    (value) => Number.isFinite(value) && value > 0,
  );
  if (!valid) {
    throw new CoinGeckoError(
      'upstream_error',
      502,
      'CoinGecko returned incomplete rate data, so no quote can be made.',
    );
  }

  const stamps = [sol?.['last_updated_at'], usdc?.['last_updated_at']]
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value) && value > 0);
  // Report the older of the two timestamps: quoting on the freshest-looking
  // half of a stale pair would overstate how current the quote is.
  const oldestStamp = stamps.length > 0 ? Math.min(...stamps) : null;

  return {
    solInr,
    solUsd,
    usdcInr,
    usdcUsd,
    dataUpdatedAt: oldestStamp ? new Date(oldestStamp * 1000).toISOString() : null,
  };
}

export interface RatesResult {
  rates: TokenRates;
  cached: boolean;
}

export async function getRates({
  apiKey,
  fetcher = fetch,
  now = () => Date.now(),
}: {
  apiKey?: string;
  fetcher?: Fetcher;
  now?: () => number;
}): Promise<RatesResult> {
  const key = apiKey?.trim();
  if (!key) {
    throw new CoinGeckoError(
      'missing_key',
      503,
      'CoinGecko is not configured on this deployment. Add COINGECKO_API_KEY to the environment variables.',
    );
  }

  const url = buildUpstreamUrl('/simple/price', RATE_PARAMS);
  const { body, cached } = await loadCachedJson({ url, apiKey: key, fetcher, now });
  return { rates: parseRates(body), cached };
}

/** One typed error for every upstream failure, whatever endpoint asked. */
function failureForResponse(response: Response): CoinGeckoError | null {
  if (response.status === 401 || response.status === 403) {
    return new CoinGeckoError(
      'invalid_key',
      503,
      'CoinGecko rejected the API key. Check that the Analyst key is still valid — Analyst plan keys expire on 31 December — and update the COINGECKO_API_KEY secret.',
    );
  }
  if (response.status === 429) {
    const retryAfter = Number(response.headers.get('retry-after'));
    return new CoinGeckoError(
      'rate_limited',
      429,
      'CoinGecko rate limit reached. Wait a moment and try again.',
      Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 60,
    );
  }
  if (response.status === 404) {
    return new CoinGeckoError(
      'not_found',
      404,
      'CoinGecko has no data for that request.',
    );
  }
  if (response.status >= 500) {
    return new CoinGeckoError(
      'upstream_error',
      502,
      'CoinGecko is having trouble right now. Try again shortly.',
    );
  }
  if (!response.ok) {
    return new CoinGeckoError(
      'upstream_error',
      502,
      `CoinGecko refused the request (${response.status}).`,
    );
  }
  return null;
}

/**
 * Read one allowlisted CoinGecko URL through the 60-second cache. The key only
 * ever travels in a header, and failures become typed CoinGeckoError values.
 */
async function loadCachedJson({
  url,
  apiKey,
  fetcher,
  now,
}: {
  url: string;
  apiKey: string;
  fetcher: Fetcher;
  now: () => number;
}): Promise<{ body: unknown; cached: boolean }> {
  const inMemory = memoryCache.get(url);
  if (inMemory && inMemory.expiresAt > now()) {
    return { body: inMemory.body, cached: true };
  }

  const response = await fetchWithTimeout(url, apiKey, fetcher);
  const failure = failureForResponse(response);
  if (failure) throw failure;

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new CoinGeckoError(
      'upstream_error',
      502,
      'CoinGecko returned a response that could not be read.',
    );
  }

  memoryCache.set(url, { expiresAt: now() + CACHE_TTL_SECONDS * 1000, body });
  return { body, cached: false };
}

export interface TokenCheckData {
  token: TokenCheckToken;
  topPool: TokenCheckPool | null;
  cached: boolean;
}

function textOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/** Numbers may arrive as strings, and a missing figure must stay null. */
function numberOrNull(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Price and top-pool data for one Solana mainnet mint. A mint CoinGecko does
 * not know (or one with no active pool) throws `not_found`, which the endpoint
 * turns into a rejection-style 404 instead of an invented token.
 */
export async function getTokenCheck({
  apiKey,
  mint,
  fetcher = fetch,
  now = () => Date.now(),
}: {
  apiKey?: string;
  mint: string;
  fetcher?: Fetcher;
  now?: () => number;
}): Promise<TokenCheckData> {
  const key = apiKey?.trim();
  if (!key) {
    throw new CoinGeckoError(
      'missing_key',
      503,
      'CoinGecko is not configured on this deployment. Add COINGECKO_API_KEY to the environment variables.',
    );
  }

  const url = buildUpstreamUrl(`/onchain/networks/solana/tokens/${mint}`, {
    include: 'top_pools',
  });
  const { body, cached } = await loadCachedJson({ url, apiKey: key, fetcher, now });
  const record = body as Record<string, unknown> | null;
  const data = record?.data as Record<string, unknown> | undefined;
  const attributes = data?.attributes as Record<string, unknown> | undefined;

  if (!attributes) {
    throw new CoinGeckoError(
      'upstream_error',
      502,
      'CoinGecko returned no token data for that mint.',
    );
  }
  if (textOrNull(attributes.address) !== mint) {
    throw new CoinGeckoError(
      'upstream_error',
      502,
      'CoinGecko returned data for a different token.',
    );
  }

  return {
    token: {
      name: textOrNull(attributes.name),
      symbol: textOrNull(attributes.symbol),
      priceUsd: numberOrNull(attributes.price_usd),
      totalReserveUsd: numberOrNull(attributes.total_reserve_in_usd),
      decimals: numberOrNull(attributes.decimals),
    },
    topPool: readTopPool(record?.included),
    cached,
  };
}

function readTopPool(included: unknown): TokenCheckPool | null {
  if (!Array.isArray(included)) return null;
  for (const entry of included) {
    if (!entry || typeof entry !== 'object') continue;
    const record = entry as Record<string, unknown>;
    if (record.type !== 'pool') continue;
    const attributes = record.attributes as Record<string, unknown> | undefined;
    if (!attributes) continue;
    const address = textOrNull(attributes.address);
    const name = textOrNull(attributes.name);
    if (!address || !name) continue;

    const relationships = record.relationships as Record<string, unknown> | undefined;
    const dex = relationships?.dex as Record<string, unknown> | undefined;
    const dexData = dex?.data as Record<string, unknown> | undefined;
    const volume = attributes.volume_usd as Record<string, unknown> | undefined;

    return {
      name,
      address,
      dex: textOrNull(dexData?.id),
      reserveUsd: numberOrNull(attributes.reserve_in_usd),
      volume24hUsd: numberOrNull(volume?.h24),
    };
  }
  return null;
}

export interface HistoryResult {
  points: PricePoint[];
  cached: boolean;
}

/**
 * INR price history for SOL or USDC, cached for 60 seconds. A series CoinGecko
 * cannot supply throws, and the endpoint answers `history_unavailable` rather
 * than an empty chart that would read as a real price.
 */
export async function getHistory({
  apiKey,
  asset,
  days = HISTORY_DAYS,
  fetcher = fetch,
  now = () => Date.now(),
}: {
  apiKey?: string;
  asset: HistoryAsset;
  days?: number;
  fetcher?: Fetcher;
  now?: () => number;
}): Promise<HistoryResult> {
  const key = apiKey?.trim();
  if (!key) {
    throw new CoinGeckoError(
      'missing_key',
      503,
      'CoinGecko is not configured on this deployment. Add COINGECKO_API_KEY to the environment variables.',
    );
  }

  const url = buildUpstreamUrl(`/coins/${COIN_IDS[asset]}/market_chart`, {
    vs_currency: 'inr',
    days: String(days),
  });
  const { body, cached } = await loadCachedJson({ url, apiKey: key, fetcher, now });
  const points = parseMarketChart(body);
  if (!points) {
    throw new CoinGeckoError(
      'upstream_error',
      502,
      'CoinGecko returned no usable price history for that token.',
    );
  }
  return { points, cached };
}
