import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  bufferedPaise,
  parseBufferBps,
  readBillPayload,
} from '../../shared/bill';
import type { BillPayload } from '../../shared/bill';
import {
  amountToBaseUnits,
  computeQuote,
  readQuotePayload,
} from '../../shared/quote';
import type { QuotePayload, TokenRates } from '../../shared/quote';
import { signToken, verifyToken } from '../../shared/hmac';
import { onRequestPost as postBill } from '../../server/api/bills';
import { onRequestGet as getQuote } from '../../server/api/quote';
import { onRequestGet as getPayments } from '../../server/api/payments';
import { onRequestGet as getHistory } from '../../server/api/price-history';
import { resetRateCache } from '../../server/_lib/coingecko';

const SECRET = 'test-signing-secret-0123456789';
const WALLET = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';

const RATES: TokenRates = {
  solInr: 12_500.5,
  solUsd: 145.2,
  usdcInr: 86,
  usdcUsd: 0.9998,
  dataUpdatedAt: null,
};

type Handler = (context: {
  request: Request;
  env: Record<string, string | undefined>;
}) => Promise<Response>;

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

async function createBill(env: Record<string, string | undefined> = {
  BILL_SIGNING_SECRET: SECRET,
}) {
  const handler = postBill as unknown as Handler;
  const response = await handler({
    request: new Request('https://app.test/api/bills', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        number: 'RI-26-011',
        client: 'Buffer Client',
        note: 'Buffer test',
        items: [{ description: 'Work', quantity: 1, unitPaise: 1_850_000 }],
        due: '2026-12-20',
        wallet: WALLET,
        bufferBps: 150,
      }),
    }),
    env,
  });
  const body = (await response.json()) as {
    bill: BillPayload;
    token: string;
  };
  return { response, bill: body.bill, token: body.token };
}

afterEach(() => {
  resetRateCache();
  vi.unstubAllGlobals();
});

describe('buffer maths', () => {
  it('adds the buffer to the bill amount', () => {
    expect(bufferedPaise(1_850_000, 0)).toBe(1_850_000);
    // 1.5% of ₹18,500 = ₹277.50
    expect(bufferedPaise(1_850_000, 150)).toBe(1_877_750);
    // 3% is the ceiling.
    expect(bufferedPaise(1_000_000, 300)).toBe(1_030_000);
  });

  it('rounds to the nearest paisa and never invents a negative buffer', () => {
    expect(bufferedPaise(333, 150)).toBe(338); // 4.995 paise → 5
    expect(bufferedPaise(1_000_000, -100)).toBe(1_000_000);
  });

  it('accepts only whole basis points from 0 to 300', () => {
    expect(parseBufferBps(undefined)).toBe(0);
    expect(parseBufferBps(null)).toBe(0);
    expect(parseBufferBps(0)).toBe(0);
    expect(parseBufferBps(150)).toBe(150);
    expect(parseBufferBps(300)).toBe(300);
    expect(parseBufferBps(301)).toBeNull();
    expect(parseBufferBps(-1)).toBeNull();
    expect(parseBufferBps(1.5)).toBeNull();
    expect(parseBufferBps('150')).toBeNull();
  });

  it('quotes the buffered amount while keeping the bill amount intact', () => {
    const quote = computeQuote({
      paise: 1_850_000,
      bufferBps: 150,
      token: 'USDC',
      rates: RATES,
      ref: WALLET,
    });
    expect(quote.paise).toBe(1_850_000);
    expect(quote.bufferBps).toBe(150);
    expect(quote.bufferPaise).toBe(27_750);
    expect(quote.payablePaise).toBe(1_877_750);
    // The token amount follows the payable total, not the bill total.
    expect(Number(quote.tokenAmount)).toBeGreaterThan((1_850_000 / 100) / 86);
    expect(amountToBaseUnits(quote.tokenAmount, 'USDC')).toBe(
      BigInt(Math.ceil((1_877_750 / 100 / 86) * 1_000_000)),
    );
  });

  it('leaves a bill without a buffer exactly as quoted', () => {
    const quote = computeQuote({
      paise: 700_000,
      token: 'SOL',
      rates: RATES,
      ref: WALLET,
    });
    expect(quote.bufferBps).toBe(0);
    expect(quote.bufferPaise).toBe(0);
    expect(quote.payablePaise).toBe(700_000);
  });

  it('keeps the buffer in a signed bill and defaults old links to zero', () => {
    const base: BillPayload = {
      v: 1,
      id: 'b1',
      number: 'RI-26-001',
      client: 'Client',
      note: '',
      items: [{ description: 'Work', quantity: 1, unitPaise: 1_000_000 }],
      paise: 1_000_000,
      bufferBps: 200,
      due: '2026-12-20',
      wallet: WALLET,
      ref: '11111111111111111111111111111111',
      iat: 1_765_000_000,
    };
    expect(readBillPayload({ ...base })?.bufferBps).toBe(200);

    const withoutBuffer = { ...base } as Record<string, unknown>;
    delete withoutBuffer.bufferBps;
    expect(readBillPayload(withoutBuffer)?.bufferBps).toBe(0);

    expect(readBillPayload({ ...base, bufferBps: 301 })).toBeNull();
    expect(readBillPayload({ ...base, bufferBps: 'high' })).toBeNull();
  });

  it('rejects a quote payload with an out-of-range buffer', () => {
    const quote: QuotePayload = {
      v: 1,
      ref: '11111111111111111111111111111111',
      paise: 1_000_000,
      bufferBps: 300,
      payablePaise: 1_030_000,
      token: 'USDC',
      amount: '119.77',
      baseUnits: '119770000',
      inrPerToken: 86,
      usdPerToken: 1,
      iat: 1_765_000_000,
      exp: 1_765_000_120,
    };
    expect(readQuotePayload({ ...quote })?.bufferBps).toBe(300);
    expect(readQuotePayload({ ...quote, bufferBps: 500 })).toBeNull();
  });
});

describe('buffer on the wire', () => {
  it('signs the buffer into the bill it creates', async () => {
    const { response, bill, token } = await createBill();
    expect(response.status).toBe(201);
    expect(bill.bufferBps).toBe(150);

    const payload = await verifyToken(SECRET, token);
    expect(payload?.bufferBps).toBe(150);
  });

  it('refuses a bill with a buffer above 3%', async () => {
    const handler = postBill as unknown as Handler;
    const response = await handler({
      request: new Request('https://app.test/api/bills', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          number: 'RI-26-012',
          client: 'Too greedy',
          note: '',
          items: [{ description: 'Work', quantity: 1, unitPaise: 100_000 }],
          due: '2026-12-20',
          wallet: WALLET,
          bufferBps: 400,
        }),
      }),
      env: { BILL_SIGNING_SECRET: SECRET },
    });
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe('invalid_bill');
  });

  it('rejects a link whose buffer was edited in the URL', async () => {
    const { token } = await createBill();
    const [encoded, signature] = token.split('.') as [string, string];
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);

    // Decode, raise the buffer, re-encode — the old signature no longer matches.
    const payload = JSON.parse(
      Buffer.from(encoded as string, 'base64url').toString('utf8'),
    ) as Record<string, unknown>;
    expect(payload.bufferBps).toBe(150);
    payload.bufferBps = 0;
    const edited = `${Buffer.from(JSON.stringify(payload)).toString('base64url')}.${signature}`;

    const handler = getQuote as unknown as Handler;
    const response = await handler({
      request: new Request(
        `https://app.test/api/quote?token=USDC&bill=${encodeURIComponent(edited)}`,
      ),
      env: { BILL_SIGNING_SECRET: SECRET, COINGECKO_API_KEY: 'test-key' },
    });
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe('invalid_signature');
    // A tampered link is refused before CoinGecko is ever called.
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('quotes from the signed bill so the buffer is applied server-side', async () => {
    const { bill, token } = await createBill();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({
          solana: { inr: 12_500.5, usd: 145.2 },
          'usd-coin': { inr: 86, usd: 0.9998 },
        }),
      ),
    );

    const handler = getQuote as unknown as Handler;
    const response = await handler({
      request: new Request(
        `https://app.test/api/quote?token=USDC&bill=${encodeURIComponent(token)}`,
      ),
      env: { BILL_SIGNING_SECRET: SECRET, COINGECKO_API_KEY: 'test-key' },
    });
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      quote: Record<string, unknown>;
      quoteToken: string;
    };

    expect(body.quote.paise).toBe(bill.paise);
    expect(body.quote.bufferBps).toBe(150);
    expect(body.quote.bufferPaise).toBe(27_750);
    expect(body.quote.payablePaise).toBe(1_877_750);

    const signed = await verifyToken(SECRET, body.quoteToken);
    expect(signed?.bufferBps).toBe(150);
    expect(signed?.payablePaise).toBe(1_877_750);
    // The signed amount is the buffered one, so a payment is checked against it.
    expect(signed?.baseUnits).toBe(
      amountToBaseUnits(String(body.quote.tokenAmount), 'USDC').toString(),
    );
  });

  it('rejects a quote whose buffer does not match the bill', async () => {
    const { bill, token } = await createBill();
    const iat = Math.floor(Date.now() / 1000);
    const mismatched: QuotePayload = {
      v: 1,
      ref: bill.ref,
      paise: bill.paise,
      bufferBps: 0,
      payablePaise: bill.paise,
      token: 'USDC',
      amount: '215.116279',
      baseUnits: '215116279',
      inrPerToken: 86,
      usdPerToken: 1,
      iat,
      exp: iat + 120,
    };
    const quoteToken = await signToken(SECRET, mismatched);

    const handler = getPayments as unknown as Handler;
    const response = await handler({
      request: new Request(
        `https://app.test/api/payments?token=${encodeURIComponent(token)}&quote=${encodeURIComponent(quoteToken)}`,
      ),
      env: { BILL_SIGNING_SECRET: SECRET },
    });
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe('quote_mismatch');
  });
});

describe('GET /api/price-history', () => {
  it('returns the parsed INR series', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({
          prices: [
            [1_765_000_000_000, 12_400],
            [1_765_003_600_000, 12_500],
          ],
        }),
      ),
    );

    const handler = getHistory as unknown as Handler;
    const response = await handler({
      request: new Request('https://app.test/api/price-history?asset=SOL&days=7'),
      env: { COINGECKO_API_KEY: 'test-key' },
    });
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      history: { asset: string; currency: string; points: unknown[] };
      meta: { cached: boolean };
    };
    expect(body.history.asset).toBe('SOL');
    expect(body.history.currency).toBe('INR');
    expect(body.history.points).toHaveLength(2);
    expect(body.meta.cached).toBe(false);
  });

  it('rejects an unknown asset before calling CoinGecko', async () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    const handler = getHistory as unknown as Handler;
    const response = await handler({
      request: new Request('https://app.test/api/price-history?asset=DOGE'),
      env: { COINGECKO_API_KEY: 'test-key' },
    });
    expect(response.status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('reports a missing key instead of an empty chart', async () => {
    const handler = getHistory as unknown as Handler;
    const response = await handler({
      request: new Request('https://app.test/api/price-history?asset=USDC'),
      env: {},
    });
    expect(response.status).toBe(503);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe('missing_key');
  });

  it('fails loudly when CoinGecko returns no usable series', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ prices: [] })));
    const handler = getHistory as unknown as Handler;
    const response = await handler({
      request: new Request('https://app.test/api/price-history?asset=SOL'),
      env: { COINGECKO_API_KEY: 'test-key' },
    });
    expect(response.status).toBe(502);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe('upstream_error');
  });

  it('serves a repeat request from the 60-second cache', async () => {
    const fetcher = vi.fn(async () =>
      jsonResponse({
        prices: [
          [1_765_000_000_000, 12_400],
          [1_765_003_600_000, 12_500],
        ],
      }),
    );
    vi.stubGlobal('fetch', fetcher);

    const handler = getHistory as unknown as Handler;
    const options = {
      request: new Request('https://app.test/api/price-history?asset=USDC'),
      env: { COINGECKO_API_KEY: 'test-key' },
    };
    await handler(options);
    const second = await handler(options);
    const body = (await second.json()) as { meta: { cached: boolean } };
    expect(body.meta.cached).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
