import { describe, expect, it } from 'vitest';
import { signToken, verifyToken } from '../../shared/hmac';
import type { BillPayload } from '../../shared/bill';
import { readBillPayload } from '../../shared/bill';
import { verifyQuote } from '../../server/_lib/signing';
import type { QuotePayload } from '../../shared/quote';

const SECRET = 'test-signing-secret-0123456789';

const bill: BillPayload = {
  v: 1,
  id: 'b1',
  number: 'RI-26-001',
  client: 'Aarthi Design Co.',
  note: 'Logo refresh',
  items: [{ description: 'Logo refresh', quantity: 1, unitPaise: 1_850_000 }],
  paise: 1_850_000,
  bufferBps: 0,
  due: '2026-12-20',
  wallet: '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU',
  ref: '11111111111111111111111111111111',
  iat: 1_765_000_000,
};

describe('HMAC tokens', () => {
  it('round-trips a bill payload', async () => {
    const token = await signToken(SECRET, bill);
    const payload = await verifyToken(SECRET, token);
    expect(payload).toEqual(bill);
    expect(readBillPayload(payload ?? {})).toEqual(bill);
  });

  it('rejects a token signed with another secret', async () => {
    const token = await signToken('another-secret-0123456789', bill);
    expect(await verifyToken(SECRET, token)).toBeNull();
  });

  it('rejects a tampered payload', async () => {
    const token = await signToken(SECRET, bill);
    const [payload, signature] = token.split('.') as [string, string];
    // Flip one character of the payload while keeping the signature.
    const flipped = payload.slice(0, -1) + (payload.endsWith('A') ? 'B' : 'A');
    expect(await verifyToken(SECRET, `${flipped}.${signature}`)).toBeNull();
  });

  it('rejects a tampered signature', async () => {
    const token = await signToken(SECRET, bill);
    const [payload, signature] = token.split('.') as [string, string];
    const flipped = signature.slice(0, -1) + (signature.endsWith('A') ? 'B' : 'A');
    expect(await verifyToken(SECRET, `${payload}.${flipped}`)).toBeNull();
  });

  it('rejects malformed tokens', async () => {
    expect(await verifyToken(SECRET, '')).toBeNull();
    expect(await verifyToken(SECRET, 'only-one-part')).toBeNull();
    expect(await verifyToken(SECRET, 'a.b.c')).toBeNull();
    expect(await verifyToken(SECRET, 'AAAA.BBBB')).toBeNull();
  });

  it('rejects a signed payload that is not a bill', async () => {
    const token = await signToken(SECRET, { v: 1, hello: 'world' });
    expect(await verifyToken(SECRET, token)).not.toBeNull();
    expect(readBillPayload((await verifyToken(SECRET, token)) ?? {})).toBeNull();
  });

  it('rejects a bill whose signed total disagrees with its items', async () => {
    const token = await signToken(SECRET, { ...bill, paise: 1 });
    const payload = await verifyToken(SECRET, token);
    expect(payload).not.toBeNull();
    expect(readBillPayload(payload ?? {})).toBeNull();
  });

  it('still verifies an expired quote, so a later check keeps the paid figures', async () => {
    const iat = 1_764_000_000;
    const quote: QuotePayload = {
      v: 1,
      ref: bill.ref,
      paise: bill.paise,
      bufferBps: 0,
      payablePaise: bill.paise,
      token: 'USDC',
      amount: '215.12',
      baseUnits: '215120000',
      inrPerToken: 86,
      usdPerToken: 1,
      iat,
      exp: iat + 120,
    };
    const token = await signToken(SECRET, quote);
    expect(await verifyQuote(SECRET, token)).toEqual(quote);
  });
});
