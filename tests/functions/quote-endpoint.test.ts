import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequestGet } from '../../server/api/quote';
import { resetRateCache } from '../../server/_lib/coingecko';
import { verifyToken } from '../../shared/hmac';

const RATES_BODY = {
  solana: { inr: 12_500.5, usd: 145.2, last_updated_at: 1_765_000_000 },
  'usd-coin': { inr: 86.04, usd: 0.998, last_updated_at: 1_765_000_100 },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

interface HandlerContext {
  request: Request;
  env: Record<string, string | undefined>;
}

const REF = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';

async function call(
  path: string,
  env: Record<string, string | undefined> = { COINGECKO_API_KEY: 'test-key' },
) {
  const handler = onRequestGet as unknown as (
    context: HandlerContext,
  ) => Promise<Response>;
  // Every real quote is bound to a bill reference.
  const url = path.startsWith('/api/quote') && !path.includes('ref=') && !path.includes('noref=1')
    ? `${path}&ref=${REF}`
    : path.replace('noref=1', 'noref=1');
  const response = await handler({
    request: new Request(`https://app.test${url}`),
    env,
  });
  const text = await response.clone().text();
  return { response, text, body: JSON.parse(text) as Record<string, unknown> };
}

afterEach(() => {
  resetRateCache();
  vi.unstubAllGlobals();
});

describe('GET /api/quote', () => {
  it('returns a server-computed quote with no-store caching', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(RATES_BODY)));

    const { response, body } = await call('/api/quote?paise=1850000&token=USDC');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');

    const quote = body.quote as Record<string, unknown>;
    expect(quote.token).toBe('USDC');
    expect(quote.paise).toBe(1_850_000);
    expect(quote.inrPerToken).toBe(86.04);
    expect(typeof quote.tokenAmount).toBe('string');
    expect(quote.ttlSeconds).toBe(120);
    expect(quote.ref).toBe(REF);
    expect((body.meta as Record<string, unknown>).cached).toBe(false);
    // Without a signing secret the rate still displays, but no quote token is
    // issued, so payments cannot proceed.
    expect(body.quoteToken).toBeNull();
    expect((body.meta as Record<string, unknown>).signing).toBe('unconfigured');

    const peg = quote.peg as Record<string, unknown>;
    expect(peg.usdPrice).toBe(0.998);
    expect(peg.breached).toBe(false);
  });

  it('flags a broken USDC peg instead of hiding it', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({
          ...RATES_BODY,
          'usd-coin': { ...RATES_BODY['usd-coin'], usd: 0.975 },
        }),
      ),
    );

    const { body } = await call('/api/quote?paise=100000&token=USDC');
    const peg = (body.quote as Record<string, unknown>).peg as Record<string, unknown>;
    expect(peg.breached).toBe(true);
    expect(peg.deviation).toBeCloseTo(0.025, 6);
  });

  it('signs the quote so the amount cannot be tampered with later', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(RATES_BODY)));
    const { body } = await call('/api/quote?paise=1850000&token=USDC', {
      COINGECKO_API_KEY: 'test-key',
      BILL_SIGNING_SECRET: 'test-signing-secret-0123456789',
    });
    expect((body.meta as Record<string, unknown>).signing).toBe('ok');
    const quoteToken = body.quoteToken as string;
    expect(typeof quoteToken).toBe('string');

    const verified = await verifyToken('test-signing-secret-0123456789', quoteToken);
    expect(verified?.ref).toBe(REF);
    expect(verified?.paise).toBe(1_850_000);
    // ₹18,500 at ₹86.04 per test USDC, rounded up to the smallest unit.
    expect(verified?.baseUnits).toBe('215016272');
  });

  it('requires a bill reference', async () => {
    const { response } = await call('/api/quote?paise=100000&token=USDC&noref=1');
    expect(response.status).toBe(400);
  });

  it('quotes SOL with the SOL rate', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(RATES_BODY)));
    const { body } = await call('/api/quote?paise=1250000&token=SOL');
    const quote = body.quote as Record<string, unknown>;
    expect(quote.inrPerToken).toBe(12_500.5);
    expect(quote.peg).toBeNull();
    // ₹12,500 at ₹12,500.50 per SOL is just under 1 SOL, rounded up.
    expect(Number(quote.tokenAmount)).toBeGreaterThan(0.99);
    expect(Number(quote.tokenAmount)).toBeLessThan(1.01);
  });

  it('serves the second request from the 60-second cache', async () => {
    const fetcher = vi.fn(async () => jsonResponse(RATES_BODY));
    vi.stubGlobal('fetch', fetcher);

    await call('/api/quote?paise=100000&token=USDC');
    const { body } = await call('/api/quote?paise=200000&token=SOL');
    expect((body.meta as Record<string, unknown>).cached).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('rejects bad input before touching CoinGecko', async () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);

    for (const path of [
      '/api/quote?paise=100&token=DOGE',
      '/api/quote?token=USDC',
      '/api/quote?paise=abc&token=USDC',
      '/api/quote?paise=-5&token=USDC',
      '/api/quote?paise=0&token=USDC',
      '/api/quote?paise=1000000000000&token=USDC',
    ]) {
      const { response, body } = await call(path);
      expect(response.status).toBe(400);
      expect((body.error as Record<string, unknown>).code).toBe('invalid_request');
    }
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('says plainly when the key is not configured', async () => {
    const { response, body } = await call('/api/quote?paise=100000&token=SOL', {});
    expect(response.status).toBe(503);
    expect((body.error as Record<string, unknown>).code).toBe('missing_key');
  });

  it('passes rate limits through with a retry delay', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({}, 429, { 'retry-after': '45' })),
    );
    const { response, body } = await call('/api/quote?paise=100000&token=SOL');
    expect(response.status).toBe(429);
    const error = body.error as Record<string, unknown>;
    expect(error.code).toBe('rate_limited');
    expect(error.retryAfterSeconds).toBe(45);
    expect(response.headers.get('retry-after')).toBe('45');
  });

  it('never echoes the API key back to the browser', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(RATES_BODY)));
    const ok = await call('/api/quote?paise=100000&token=USDC', {
      COINGECKO_API_KEY: 'leak-me-not',
    });
    expect(ok.text).not.toContain('leak-me-not');

    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({}, 401)));
    resetRateCache();
    const rejected = await call('/api/quote?paise=100000&token=USDC', {
      COINGECKO_API_KEY: 'leak-me-not',
    });
    expect(rejected.text).not.toContain('leak-me-not');
    expect(rejected.response.status).toBe(503);
  });
});
