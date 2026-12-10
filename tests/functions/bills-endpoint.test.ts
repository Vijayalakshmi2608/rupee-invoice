import { describe, expect, it } from 'vitest';
import { onRequestPost } from '../../server/api/bills';
import { onRequestGet as getBill } from '../../server/api/bill';
import { base58Decode } from '../../shared/base58';

const SECRET = 'test-signing-secret-0123456789';
const WALLET = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';

const draft = {
  id: 'client-draft-id',
  number: 'RI-26-007',
  client: 'Aarthi Design Co.',
  note: 'Logo refresh + brand guide',
  items: [
    { description: 'Logo refresh', quantity: 1, unitPaise: 1_250_000 },
    { description: 'Brand guide', quantity: 1, unitPaise: 600_000 },
  ],
  due: '2026-12-20',
  wallet: WALLET,
};

type Handler = (context: { request: Request; env: Record<string, string | undefined> }) => Promise<Response>;

async function postBill(body: unknown, env: Record<string, string | undefined> = { BILL_SIGNING_SECRET: SECRET }) {
  const handler = onRequestPost as unknown as Handler;
  const response = await handler({
    request: new Request('https://app.test/api/bills', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
    env,
  });
  const text = await response.clone().text();
  return { response, text, body: JSON.parse(text) as Record<string, unknown> };
}

async function fetchBill(token: string, env: Record<string, string | undefined> = { BILL_SIGNING_SECRET: SECRET }) {
  const handler = getBill as unknown as Handler;
  const response = await handler({
    request: new Request(`https://app.test/api/bill?token=${encodeURIComponent(token)}`),
    env,
  });
  const text = await response.clone().text();
  return { response, text, body: JSON.parse(text) as Record<string, unknown> };
}

describe('POST /api/bills', () => {
  it('signs a bill and returns a link token', async () => {
    const { response, text, body } = await postBill(draft);
    expect(response.status).toBe(201);
    expect(text).not.toContain(SECRET);

    const bill = body.bill as Record<string, unknown>;
    expect(bill.number).toBe('RI-26-007');
    expect(bill.paise).toBe(1_850_000);
    expect(bill.wallet).toBe(WALLET);
    // The server owns identity and the reference.
    expect(bill.id).not.toBe(draft.id);
    expect(base58Decode(String(bill.ref))?.length).toBe(32);
    expect(typeof body.token).toBe('string');
  });

  it('refuses to sign without a secret instead of inventing one', async () => {
    const { response, body } = await postBill(draft, {});
    expect(response.status).toBe(503);
    expect((body.error as Record<string, unknown>).code).toBe('signing_not_configured');
  });

  it('rejects a short secret as unset', async () => {
    const { response } = await postBill(draft, { BILL_SIGNING_SECRET: 'short' });
    expect(response.status).toBe(503);
  });

  it('rejects seed phrases and private keys in the wallet field', async () => {
    for (const wallet of [
      'legal winner thank year wave sausage worth useful legal winner thank yellow',
      `[${Array.from({ length: 64 }, () => 7).join(',')}]`,
    ]) {
      const { response, body } = await postBill({ ...draft, wallet });
      expect(response.status).toBe(400);
      expect((body.error as Record<string, unknown>).code).toBe('invalid_wallet');
    }
  });

  it('rejects malformed bills', async () => {
    const cases = [
      { ...draft, items: [] },
      { ...draft, number: 'invoice-1' },
      { ...draft, due: '20/12/2026' },
      { ...draft, client: '' },
      { ...draft, items: [{ description: 'Work', quantity: 0, unitPaise: 1000 }] },
    ];
    for (const body of cases) {
      const { response } = await postBill(body);
      expect(response.status).toBe(400);
    }
  });

  it('rejects a non-JSON body', async () => {
    const handler = onRequestPost as unknown as Handler;
    const response = await handler({
      request: new Request('https://app.test/api/bills', {
        method: 'POST',
        headers: { 'content-type': 'text/plain' },
        body: 'hello',
      }),
      env: { BILL_SIGNING_SECRET: SECRET },
    });
    expect(response.status).toBe(415);
  });
});

describe('GET /api/bill', () => {
  it('returns the bill for a valid token', async () => {
    const { body: created } = await postBill(draft);
    const token = String(created.token);
    const { response, body } = await fetchBill(token);
    expect(response.status).toBe(200);
    expect((body.bill as Record<string, unknown>).client).toBe('Aarthi Design Co.');
  });

  it('rejects a tampered link before rendering anything', async () => {
    const { body: created } = await postBill(draft);
    const token = String(created.token);
    const [payload, signature] = token.split('.') as [string, string];
    // Change the first payload character while keeping the valid signature.
    const swapped = payload.startsWith('e') ? 'f' : 'e';
    const tampered = `${swapped}${payload.slice(1)}.${signature}`;

    const { response, body } = await fetchBill(tampered);
    expect(response.status).toBe(400);
    expect((body.error as Record<string, unknown>).code).toBe('invalid_signature');
  });

  it('rejects a link signed for another deployment', async () => {
    const { body: created } = await postBill(draft);
    const { response } = await fetchBill(String(created.token), {
      BILL_SIGNING_SECRET: 'another-deployment-secret-9876',
    });
    expect(response.status).toBe(400);
  });

  it('requires a token', async () => {
    const handler = getBill as unknown as Handler;
    const response = await handler({
      request: new Request('https://app.test/api/bill'),
      env: { BILL_SIGNING_SECRET: SECRET },
    });
    expect(response.status).toBe(400);
  });
});
