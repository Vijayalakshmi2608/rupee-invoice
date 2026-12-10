import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CoinGeckoError,
  PathNotAllowedError,
  buildUpstreamUrl,
  getRates,
  getTokenCheck,
  resetRateCache,
} from '../../server/_lib/coingecko';

const RATES_BODY = {
  solana: { inr: 12_500.5, usd: 145.2, last_updated_at: 1_765_000_000 },
  'usd-coin': { inr: 86.04, usd: 1.0002, last_updated_at: 1_765_000_100 },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

afterEach(() => {
  resetRateCache();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('endpoint allowlist', () => {
  it('builds a URL for the one rate path', () => {
    const url = buildUpstreamUrl('/simple/price', {
      ids: 'solana,usd-coin',
      vs_currencies: 'inr,usd',
      include_last_updated_at: 'true',
    });
    expect(url.startsWith('https://pro-api.coingecko.com/api/v3/simple/price?')).toBe(true);
    expect(new URL(url).searchParams.get('ids')).toBe('solana,usd-coin');
  });

  it('rejects every other CoinGecko path', () => {
    expect(() => buildUpstreamUrl('/coins/bitcoin', {})).toThrow(PathNotAllowedError);
    expect(() => buildUpstreamUrl('/simple/token_price/solana', {})).toThrow(
      PathNotAllowedError,
    );
    expect(() => buildUpstreamUrl('/onchain/networks/solana/pools', {})).toThrow(
      PathNotAllowedError,
    );
    expect(() => buildUpstreamUrl('/ping', {})).toThrow(PathNotAllowedError);
    expect(() => buildUpstreamUrl('https://evil.example/steal', {})).toThrow(
      PathNotAllowedError,
    );
  });

  it('drops query parameters that are not on the allowlist', () => {
    const url = buildUpstreamUrl('/simple/price', {
      ids: 'solana',
      x_cg_pro_api_key: 'should-never-be-in-a-url',
      arbitrary: 'nope',
    });
    expect(url).not.toContain('should-never-be-in-a-url');
    expect(url).not.toContain('arbitrary');
  });
});

const MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const POOL = '6nZfZE76wXYCSnRwmpQs1Dvz9QqyYNEzffDRUccHKvQy';

function tokenBody({
  price = '1.0002',
  reserve = '5931084273.5451',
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

describe('onchain token allowlist', () => {
  it('builds the Solana token URL with top pools included', () => {
    const url = buildUpstreamUrl(`/onchain/networks/solana/tokens/${MINT}`, {
      include: 'top_pools',
    });
    expect(
      url.startsWith(
        `https://pro-api.coingecko.com/api/v3/onchain/networks/solana/tokens/${MINT}`,
      ),
    ).toBe(true);
    expect(new URL(url).searchParams.get('include')).toBe('top_pools');
  });

  it('refuses other networks, bad addresses and extra segments', () => {
    expect(() =>
      buildUpstreamUrl(`/onchain/networks/eth/tokens/${MINT}`, {}),
    ).toThrow(PathNotAllowedError);
    expect(() =>
      buildUpstreamUrl('/onchain/networks/solana/tokens/not-a-mint', {}),
    ).toThrow(PathNotAllowedError);
    expect(() => buildUpstreamUrl('/onchain/networks/solana/tokens', {})).toThrow(
      PathNotAllowedError,
    );
    expect(() =>
      buildUpstreamUrl(`/onchain/networks/solana/tokens/${MINT}/pools`, {}),
    ).toThrow(PathNotAllowedError);
    expect(() =>
      buildUpstreamUrl('/onchain/networks/solana/tokens/..', {}),
    ).toThrow(PathNotAllowedError);
  });

  it('drops parameters that are not allowlisted on the token path', () => {
    const url = buildUpstreamUrl(`/onchain/networks/solana/tokens/${MINT}`, {
      include: 'top_pools',
      x_cg_pro_api_key: 'should-never-be-in-a-url',
    });
    expect(url).not.toContain('should-never-be-in-a-url');
  });
});

describe('token check data', () => {
  it('parses the token and its top pool', async () => {
    const fetcher = vi.fn(async () => jsonResponse(tokenBody()));
    const data = await getTokenCheck({ apiKey: 'k', mint: MINT, fetcher });

    expect(data.token.symbol).toBe('USDC');
    expect(data.token.name).toBe('USD Coin');
    expect(data.token.priceUsd).toBeCloseTo(1.0002);
    expect(data.token.totalReserveUsd).toBeCloseTo(296594080.9);
    expect(data.token.decimals).toBe(6);
    expect(data.topPool).toEqual({
      name: 'MONERO / USDC',
      address: POOL,
      dex: 'raydium-clmm',
      reserveUsd: 5931084273.5451,
      volume24hUsd: 1049592.5,
    });
    expect(data.cached).toBe(false);
  });

  it('keeps a missing price or reserve as null, never zero', async () => {
    const fetcher = async () =>
      jsonResponse(tokenBody({ price: null, reserve: null }));
    const data = await getTokenCheck({ apiKey: 'k', mint: MINT, fetcher });

    expect(data.token.priceUsd).toBeNull();
    expect(data.topPool?.reserveUsd).toBeNull();
  });

  it('caches a token check for 60 seconds', async () => {
    let clock = 5_000_000;
    const fetcher = vi.fn(async () => jsonResponse(tokenBody()));
    const options = { apiKey: 'k', mint: MINT, fetcher, now: () => clock };

    expect((await getTokenCheck(options)).cached).toBe(false);
    expect((await getTokenCheck(options)).cached).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);

    clock += 61_000;
    expect((await getTokenCheck(options)).cached).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('maps an unknown mint to not_found', async () => {
    const fetcher = async () =>
      jsonResponse({ status: { error_code: 404 } }, 404);
    const error = await getTokenCheck({ apiKey: 'k', mint: MINT, fetcher }).catch(
      (caught: CoinGeckoError) => caught,
    );
    expect(error).toBeInstanceOf(CoinGeckoError);
    expect((error as CoinGeckoError).code).toBe('not_found');
  });

  it('refuses data that belongs to another mint', async () => {
    const fetcher = async () =>
      jsonResponse(tokenBody({ address: POOL }));
    const error = await getTokenCheck({ apiKey: 'k', mint: MINT, fetcher }).catch(
      (caught: CoinGeckoError) => caught,
    );
    expect((error as CoinGeckoError).code).toBe('upstream_error');
  });

  it('requires a key before calling CoinGecko', async () => {
    const fetcher = vi.fn();
    const error = await getTokenCheck({ apiKey: undefined, mint: MINT, fetcher }).catch(
      (caught: CoinGeckoError) => caught,
    );
    expect((error as CoinGeckoError).code).toBe('missing_key');
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe('rate fetching', () => {
  it('explains a missing key instead of calling upstream', async () => {
    const fetcher = vi.fn();
    await expect(getRates({ apiKey: undefined, fetcher })).rejects.toMatchObject({
      code: 'missing_key',
      status: 503,
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('sends the key as a header and never returns it', async () => {
    const fetcher = vi.fn(async () => jsonResponse(RATES_BODY));
    const result = await getRates({ apiKey: 'super-secret-key', fetcher });
    const [, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>)['x-cg-pro-api-key']).toBe(
      'super-secret-key',
    );
    expect(JSON.stringify(result)).not.toContain('super-secret-key');
    expect(result.rates.solInr).toBe(12_500.5);
    expect(result.rates.dataUpdatedAt).toBe(
      new Date(1_765_000_000 * 1000).toISOString(),
    );
  });

  it('caches rates for 60 seconds', async () => {
    let clock = 1_000_000;
    const fetcher = vi.fn(async () => jsonResponse(RATES_BODY));
    const options = { apiKey: 'k', fetcher, now: () => clock };

    const first = await getRates(options);
    expect(first.cached).toBe(false);

    const second = await getRates(options);
    expect(second.cached).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);

    clock += 59_000;
    await getRates(options);
    expect(fetcher).toHaveBeenCalledTimes(1);

    clock += 2_000;
    const refreshed = await getRates(options);
    expect(refreshed.cached).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('maps a rejected key to a friendly expiry message', async () => {
    const fetcher = async () => jsonResponse({ error: 'invalid' }, 401);
    const error = await getRates({ apiKey: 'bad', fetcher }).catch(
      (caught: CoinGeckoError) => caught,
    );
    expect(error).toBeInstanceOf(CoinGeckoError);
    expect((error as CoinGeckoError).code).toBe('invalid_key');
    expect((error as CoinGeckoError).message).toContain('31 December');
  });

  it('maps rate limits with a retry delay', async () => {
    const fetcher = async () => jsonResponse({}, 429, { 'retry-after': '30' });
    const error = await getRates({ apiKey: 'k', fetcher }).catch(
      (caught: CoinGeckoError) => caught,
    );
    expect((error as CoinGeckoError).code).toBe('rate_limited');
    expect((error as CoinGeckoError).retryAfterSeconds).toBe(30);
  });

  it('maps upstream failures and unreadable bodies', async () => {
    const serverError = await getRates({
      apiKey: 'k',
      fetcher: async () => jsonResponse({}, 503),
    }).catch((caught: CoinGeckoError) => caught);
    expect((serverError as CoinGeckoError).code).toBe('upstream_error');

    const badBody = await getRates({
      apiKey: 'k',
      fetcher: async () => new Response('not json', { status: 200 }),
    }).catch((caught: CoinGeckoError) => caught);
    expect((badBody as CoinGeckoError).code).toBe('upstream_error');

    const incomplete = await getRates({
      apiKey: 'k',
      fetcher: async () => jsonResponse({ solana: { inr: 1 } }),
    }).catch((caught: CoinGeckoError) => caught);
    expect((incomplete as CoinGeckoError).code).toBe('upstream_error');
  });

  it('times out instead of hanging', async () => {
    vi.useFakeTimers();
    const fetcher = (_url: string, init: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      });

    const pending = getRates({ apiKey: 'k', fetcher: fetcher as typeof fetch }).catch(
      (caught: CoinGeckoError) => caught,
    );
    await vi.advanceTimersByTimeAsync(5_100);
    const error = await pending;
    expect((error as CoinGeckoError).code).toBe('upstream_timeout');
  });
});

/**
 * Runs only when COINGECKO_API_KEY is present in the environment, so the real
 * upstream is verified when a key is available and skipped otherwise.
 */
describe.skipIf(!process.env.COINGECKO_API_KEY)('live CoinGecko', () => {
  it('returns real INR rates for SOL and USDC', async () => {
    resetRateCache();
    const { rates, cached } = await getRates({
      apiKey: process.env.COINGECKO_API_KEY,
    });

    expect(Number.isFinite(rates.solInr)).toBe(true);
    expect(rates.solInr).toBeGreaterThan(100);
    expect(Number.isFinite(rates.usdcInr)).toBe(true);
    expect(rates.usdcInr).toBeGreaterThan(10);
    expect(cached).toBe(false);

    console.log(
      `live rates: 1 SOL = ₹${rates.solInr}, 1 USDC = ₹${rates.usdcInr} ($${rates.usdcUsd}), data ${rates.dataUpdatedAt}`,
    );
  }, 20_000);

  it('reads real USDC price and top-pool liquidity', async () => {
    resetRateCache();
    const data = await getTokenCheck({
      apiKey: process.env.COINGECKO_API_KEY,
      mint: MINT,
    });

    expect(data.token.symbol).toBe('USDC');
    expect(data.token.priceUsd).toBeGreaterThan(0.9);
    expect(data.token.priceUsd).toBeLessThan(1.1);
    expect(data.topPool?.reserveUsd ?? 0).toBeGreaterThan(50_000);

    console.log(
      `live token check: USDC $${data.token.priceUsd}, top pool ${data.topPool?.name} (${data.topPool?.dex}) reserve $${data.topPool?.reserveUsd}`,
    );
  }, 20_000);
});
