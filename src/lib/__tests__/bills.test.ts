import { describe, expect, it } from 'vitest';
import {
  billStatus,
  billTotalPaise,
  demoBills,
  isKeptQuote,
  nextBillNumber,
  parseStoredBills,
  totalsByStatus,
  verifiedPayment,
} from '../bills';
import type { Bill, BillItem, KeptQuote } from '../bills';
import type { Quote } from '../../../shared/quote';
import { validateWalletAddress } from '../wallet';

const NOW = new Date(2026, 11, 6, 10, 0, 0);

function item(id: string, quantity: number, unitPaise: number): BillItem {
  return { id, description: `Item ${id}`, quantity, unitPaise };
}

function bill(overrides: Partial<Bill> = {}): Bill {
  return {
    id: 'bill-1',
    number: 'RI-26-001',
    clientName: 'Test Client',
    clientNote: '',
    items: [item('a', 2, 50_000)],
    totalPaise: 100_000,
    bufferBps: 0,
    createdAt: NOW.toISOString(),
    dueDate: '2026-12-20',
    receiveWallet: '11111111111111111111111111111111',
    reference: 'ref',
    linkToken: null,
    isDemo: false,
    payment: null,
    exception: null,
    ...overrides,
  };
}

describe('bill totals', () => {
  it('multiplies quantity by unit price in paise', () => {
    expect(billTotalPaise(bill())).toBe(100_000);
    expect(
      billTotalPaise(bill({ items: [item('a', 3, 1_000), item('b', 1, 250_000)] })),
    ).toBe(253_000);
  });
});

describe('derived status', () => {
  it('is paid only when a payment record exists', () => {
    const paid = bill({
      dueDate: '2026-01-01',
      payment: {
        mode: 'chain',
        paidAt: NOW.toISOString(),
        token: 'USDC',
        tokenAmount: '1.2',
        inrPerToken: 86,
        quotedAt: NOW.toISOString(),
      },
    });
    expect(billStatus(paid, NOW)).toBe('paid');
  });

  it('turns overdue from the due date when nothing was paid', () => {
    expect(billStatus(bill({ dueDate: '2026-12-01' }), NOW)).toBe('overdue');
    expect(billStatus(bill({ dueDate: '2026-12-07' }), NOW)).toBe('unpaid');
  });

  it('keeps an exception as an exception, never as paid or overdue', () => {
    const exception = bill({
      dueDate: '2026-01-01',
      exception: { code: 'underpaid', detail: 'Received less than quoted.' },
    });
    expect(billStatus(exception, NOW)).toBe('exception');
    expect(billStatus(exception, NOW)).not.toBe('paid');
  });

  it('refuses to mark a bill paid when an exception is present', () => {
    const contradictory = bill({
      exception: { code: 'wrong_token', detail: 'Wrong mint.' },
      payment: {
        mode: 'chain',
        paidAt: NOW.toISOString(),
        token: 'SOL',
        tokenAmount: '0.1',
        inrPerToken: 15_000,
        quotedAt: NOW.toISOString(),
      },
    });
    // The server never writes both. If the stored data is ever contradictory,
    // the safe answer is the exception, never Paid.
    expect(billStatus(contradictory, NOW)).toBe('exception');
  });
});

describe('dashboard totals', () => {
  it('groups rupee totals by derived status', () => {
    const bills = demoBills(NOW);
    const totals = totalsByStatus(bills, NOW);
    expect(totals.paid.count).toBe(1);
    expect(totals.overdue.count).toBe(1);
    expect(totals.exception.count).toBe(1);
    expect(totals.unpaid.count).toBe(2);
    expect(totals.paid.paise).toBe(975_000);
    expect(
      totals.paid.paise +
        totals.unpaid.paise +
        totals.overdue.paise +
        totals.exception.paise,
    ).toBe(bills.reduce((total, entry) => total + billTotalPaise(entry), 0));
  });
});

describe('bill numbering', () => {
  it('starts at 001 for the current year', () => {
    expect(nextBillNumber([], NOW)).toBe('RI-26-001');
  });

  it('continues from the highest number', () => {
    expect(
      nextBillNumber(
        [bill({ number: 'RI-26-003' }), bill({ number: 'RI-26-011' })],
        NOW,
      ),
    ).toBe('RI-26-012');
  });
});

describe('stored bill validation', () => {
  it('keeps real bills and drops demo or malformed rows', () => {
    const real = bill();
    const demo = bill({ id: 'demo-1', isDemo: true });
    const malformed = { id: 'x', clientName: 'No total' };
    const legacy = { ...real, id: 'legacy-1', linkToken: undefined };
    const rows = parseStoredBills([real, demo, malformed, null, 42, legacy]);
    expect(rows).toHaveLength(2);
    expect(rows[0]?.id).toBe('bill-1');
    // A bill written before signed links existed reads back with no token.
    expect(rows[1]?.linkToken).toBeNull();
  });

  it('survives corrupt JSON and non-array payloads', () => {
    expect(parseStoredBills('{not json')).toEqual([]);
    expect(parseStoredBills('{"bills":[]}')).toEqual([]);
    expect(parseStoredBills(null)).toEqual([]);
    expect(parseStoredBills('[]')).toEqual([]);
  });

  it('rejects bills with an unsafe total or a bad due date', () => {
    expect(parseStoredBills([bill({ totalPaise: 12.5 })])).toHaveLength(0);
    expect(parseStoredBills([bill({ dueDate: '12/12/2026' })])).toHaveLength(0);
  });

  it('parses a stored JSON string into bills', () => {
    const rows = parseStoredBills(JSON.stringify([bill()]));
    expect(rows).toHaveLength(1);
  });
});

describe('receipt eligibility', () => {
  const chainPayment = {
    mode: 'chain' as const,
    signature: '5' + 'x'.repeat(80),
    paidAt: NOW.toISOString(),
    token: 'USDC' as const,
    tokenAmount: '199.05',
    inrPerToken: 92.94,
    quotedAt: NOW.toISOString(),
  };

  it('accepts only a chain payment with a signature', () => {
    expect(verifiedPayment(bill({ payment: chainPayment }))?.signature).toBe(
      chainPayment.signature,
    );
    expect(
      verifiedPayment(
        bill({ payment: { ...chainPayment, signature: undefined } }),
      ),
    ).toBeNull();
    expect(
      verifiedPayment(bill({ payment: { ...chainPayment, mode: 'demo' } })),
    ).toBeNull();
    expect(verifiedPayment(bill())).toBeNull();
  });
});

describe('kept payment quotes', () => {
  const quote: Quote = {
    token: 'USDC',
    ref: 'ref',
    paise: 100_000,
    bufferBps: 0,
    bufferPaise: 0,
    payablePaise: 100_000,
    inrTotal: 1_000,
    inrPerToken: 86,
    tokenAmount: '11.627907',
    usdPerToken: 1,
    peg: { usdPrice: 1, deviation: 0, breached: false },
    quotedAt: '2026-12-06T10:00:00.000Z',
    expiresAt: '2026-12-06T10:02:00.000Z',
    ttlSeconds: 120,
    dataUpdatedAt: null,
    source: 'coingecko',
  };

  function kept(overrides: Partial<KeptQuote> = {}): KeptQuote {
    return {
      ref: 'ref',
      quote,
      quoteToken: 'payload.signature',
      keptAt: quote.quotedAt,
      settledAt: null,
      ...overrides,
    };
  }

  it('accepts a quote kept for its own reference, settled or not', () => {
    expect(isKeptQuote(kept())).toBe(true);
    expect(isKeptQuote(kept({ settledAt: quote.quotedAt }))).toBe(true);
  });

  it('rejects a quote that belongs to another bill reference', () => {
    expect(isKeptQuote(kept({ ref: 'another-ref' }))).toBe(false);
  });

  it('rejects a record without a signed token or with bad figures', () => {
    expect(isKeptQuote(kept({ quoteToken: '' }))).toBe(false);
    expect(isKeptQuote(kept({ quote: { ...quote, paise: 1.5 } }))).toBe(false);
    expect(isKeptQuote(kept({ quote: { ...quote, token: 'BTC' as Quote['token'] } }))).toBe(
      false,
    );
    expect(isKeptQuote(kept({ quote: { ...quote, ref: 'other' } }))).toBe(false);
  });

  it('rejects a settled marker that is not a timestamp', () => {
    expect(isKeptQuote({ ...kept(), settledAt: 42 })).toBe(false);
  });
});

describe('demo data is clearly demo data', () => {
  it('is flagged and uses valid addresses instead of invented ones', () => {
    const bills = demoBills(NOW);
    expect(bills).toHaveLength(5);
    for (const entry of bills) {
      expect(entry.isDemo).toBe(true);
      expect(validateWalletAddress(entry.receiveWallet).ok).toBe(true);
      expect(billTotalPaise(entry)).toBe(entry.totalPaise);
    }
  });

  it('has no chain signature pretending to be a real payment', () => {
    for (const entry of demoBills(NOW)) {
      if (entry.payment) {
        expect(entry.payment.mode).toBe('demo');
        expect(entry.payment.signature).toBeUndefined();
      }
    }
  });
});
