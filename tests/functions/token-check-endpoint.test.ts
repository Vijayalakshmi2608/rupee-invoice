import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetRateCache } from '../../server/_lib/coingecko';
import { onRequestGet } from '../../server/api/token-check';

const MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const POOL = '6nZfZE76wXYCSnRwmpQs1Dvz9QqyYNEzffDRUccHKvQy';
const ENV = { COINGECKO_API_KEY: 'test-key' };

type Handler = (context: {
  request: Request;
  env: Record<string, string | undefined>;
}) => Promise<Response>;

function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

function tokenBody({
  price = '1.0002',
  reserve = '75000.5',
  address = MINT,
}: {
  price?: string | null;
  reserve?: string | null;
  address?: string;
} = {}) {
  return {
    data: {
      id: `solana_${MINT}`,
      type: 'token',
      attributes: {
        address,
        name: 'USD Coin',
        symbol: 'USDC',
        decimals: 6,
        price_usd: price,
        total_reserve_in_usd: '296594080.9',
      },
    },
    included: [
      {
        id: `solana_${POOL}`,
        type: 'pool',
        attributes: {
          address: POOL,
          name: 'MONERO / USDC',
          reserve_in_usd: reserve,
          volume_usd: { h24: '1049592.5' },
        },
        relationships: { dex: { data: { id: 'raydium-clmm' } } },
      },
    ],
  };
}

async function check(
  params: Record<string, string>,
  env: Record<string, string | undefined> = ENV,
) {
  const handler = onRequestGet as unknown as Handler;
  const query = new URLSearchParams(params).toString();
  const response = await handler({
    request: new Request(`https://app.test/api/token-check?${query}`),
    env,
  });
  const text = await response.clone().text();
  return { response, text, body: JSON.parse(text) as Record<string, unknown> };
}

afterEach(() => {
  resetRateCache();
  vi.unstubAllGlobals();
});

describe('GET /api/token-check input guards', () => {
  it('requires a mint', async () => {
    const { response, body } = await check({});
    expect(response.status).toBe(400);
    expect((body.error as Record<string, unknown>).code).toBe('invalid_request');
  });

  it('rejects a mint that is not a 32-byte base58 address', async () => {
    for (const mint of ['not-a-mint', '0x1234', '1111']) {
      const { response, body } = await check({ mint });
      expect(response.status).toBe(400);
      expect((body.error as Record<string, unknown>).code).toBe('invalid_request');
    }
  });
});

describe('GET /api/token-check decisions', () => {
  it('accepts a priced token whose top pool clears the floor', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(tokenBody())));
    const { response, body } = await check({ mint: MINT });

    expect(response.status).toBe(200);
    expect(body.decision).toBe('accepted');
    expect(body.reason).toBeNull();
    expect(body.mint).toBe(MINT);
    expect(body.rule).toEqual({ minTopPoolUsd: 50_000 });
    expect(body.source).toBe('coingecko');
    expect(typeof body.checkedAt).toBe('string');
    expect((body.topPool as Record<string, unknown>).name).toBe('MONERO / USDC');
    expect(
      (body.token as Record<string, unknown>).priceUsd,
    ).toBeCloseTo(1.0002);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('rejects a token whose top pool is below the floor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(tokenBody({ reserve: '49999.99' }))),
    );
    const { response, body } = await check({ mint: MINT });

    expect(response.status).toBe(200);
    expect(body.decision).toBe('rejected');
    expect(body.reason).toBe('thin_liquidity');
  });

  it('rejects a token with no reported price instead of guessing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(tokenBody({ price: null }))),
    );
    const { response, body } = await check({ mint: MINT });

    expect(response.status).toBe(200);
    expect(body.decision).toBe('rejected');
    expect(body.reason).toBe('no_price');
  });

  it('rejects a token with no pool reserve figure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(tokenBody({ reserve: null }))),
    );
    const { response, body } = await check({ mint: MINT });

    expect(response.status).toBe(200);
    expect(body.decision).toBe('rejected');
    expect(body.reason).toBe('no_pool');
  });

  it('answers not_found for an unknown mint', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({ status: { error_code: 404 } }, 404)),
    );
    const { response, body } = await check({ mint: MINT });

    expect(response.status).toBe(404);
    expect((body.error as Record<string, unknown>).code).toBe('not_found');
  });

  it('maps rate limits and passes the retry delay through', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({}, 429, { 'retry-after': '12' })),
    );
    const { response, body } = await check({ mint: MINT });

    expect(response.status).toBe(429);
    expect((body.error as Record<string, unknown>).code).toBe('rate_limited');
    expect((body.error as Record<string, unknown>).retryAfterSeconds).toBe(12);
    expect(response.headers.get('retry-after')).toBe('12');
  });

  it('explains a missing key instead of calling CoinGecko', async () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    const { response, body } = await check({ mint: MINT }, {});

    expect(response.status).toBe(503);
    expect((body.error as Record<string, unknown>).code).toBe('missing_key');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('never echoes the CoinGecko key', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(tokenBody())));
    const { text } = await check({ mint: MINT });
    expect(text).not.toContain('test-key');
  });
});
