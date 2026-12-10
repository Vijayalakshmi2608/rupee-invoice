import { describe, expect, it } from 'vitest';
import { onRequestPost } from '../../server/api/bills';
import { onRequestGet as getPayments } from '../../server/api/payments';
import { signToken } from '../../shared/hmac';
import type { QuotePayload } from '../../shared/quote';

const SECRET = 'test-signing-secret-0123456789';
const WALLET = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';

type Handler = (context: { request: Request; env: Record<string, string | undefined> }) => Promise<Response>;

async function createBill() {
  const handler = onRequestPost as unknown as Handler;
  const response = await handler({
    request: new Request('https://app.test/api/bills', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        number: 'RI-26-009',
        client: 'Nivetha Legal',
        note: 'Brochure',
        items: [{ description: 'Brochure layout', quantity: 1, unitPaise: 620_000 }],
        due: '2026-12-20',
        wallet: WALLET,
      }),
    }),
    env: { BILL_SIGNING_SECRET: SECRET },
  });
  const body = (await response.json()) as { bill: Record<string, unknown>; token: string };
  return { bill: body.bill, token: body.token };
}

function quoteFor(bill: Record<string, unknown>, overrides: Partial<QuotePayload> = {}): QuotePayload {
  const iat = Math.floor(Date.now() / 1000);
  return {
    v: 1,
    ref: String(bill.ref),
    paise: Number(bill.paise),
    bufferBps: 0,
    payablePaise: Number(bill.paise),
    token: 'USDC',
    amount: '72.1',
    baseUnits: '72100000',
    inrPerToken: 86,
    usdPerToken: 1,
    iat,
    exp: iat + 120,
    ...overrides,
  };
}

async function getPayment(params: Record<string, string>, env: Record<string, string | undefined> = { BILL_SIGNING_SECRET: SECRET }) {
  const handler = getPayments as unknown as Handler;
  const query = new URLSearchParams(params).toString();
  const response = await handler({
    request: new Request(`https://app.test/api/payments?${query}`),
    env,
  });
  const text = await response.clone().text();
  return { response, text, body: JSON.parse(text) as Record<string, unknown> };
}

describe('GET /api/payments input guards', () => {
  it('requires a bill token', async () => {
    const { response } = await getPayment({});
    expect(response.status).toBe(400);
  });

  it('rejects a bill token that fails its signature', async () => {
    const { token } = await createBill();
    const [payload, signature] = token.split('.') as [string, string];
    const tampered = `${payload.startsWith('e') ? 'f' : 'e'}${payload.slice(1)}.${signature}`;
    const { response, body } = await getPayment({ token: tampered });
    expect(response.status).toBe(400);
    expect((body.error as Record<string, unknown>).code).toBe('invalid_signature');
  });

  it('rejects a tampered quote instead of trusting its amount', async () => {
    const { bill, token } = await createBill();
    const quote = await signToken(SECRET, quoteFor(bill, { baseUnits: '1' }));
    const [payload, signature] = quote.split('.') as [string, string];
    const tampered = `${payload.startsWith('e') ? 'f' : 'e'}${payload.slice(1)}.${signature}`;

    const { response, body } = await getPayment({ token, quote: tampered });
    expect(response.status).toBe(400);
    expect((body.error as Record<string, unknown>).code).toBe('invalid_quote');
  });

  it('rejects a quote issued for a different bill', async () => {
    const first = await createBill();
    const second = await createBill();
    const wrongQuote = await signToken(SECRET, quoteFor(first.bill));

    const { response, body } = await getPayment({
      token: second.token,
      quote: wrongQuote,
    });
    expect(response.status).toBe(400);
    expect((body.error as Record<string, unknown>).code).toBe('quote_mismatch');
  });

  it('rejects a quote for a different amount on the same bill', async () => {
    const { bill, token } = await createBill();
    const wrongAmount = await signToken(SECRET, quoteFor(bill, { paise: 1 }));
    const { response, body } = await getPayment({ token, quote: wrongAmount });
    expect(response.status).toBe(400);
    expect((body.error as Record<string, unknown>).code).toBe('quote_mismatch');
  });

  it('reports a missing signing secret', async () => {
    const { token } = await createBill();
    const { response, body } = await getPayment({ token }, {});
    expect(response.status).toBe(503);
    expect((body.error as Record<string, unknown>).code).toBe('signing_not_configured');
  });
});
