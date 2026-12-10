import type { BillPayload } from '../../shared/bill';
import type { Quote } from '../../shared/quote';
import { base58Encode } from './base58';
import { isPastDue } from './money';

export interface BillItem {
  id: string;
  description: string;
  quantity: number;
  unitPaise: number;
}

export type PaymentToken = 'SOL' | 'USDC';

export interface BillPayment {
  /** 'chain' means a devnet transaction was verified by the server. */
  mode: 'chain' | 'demo';
  signature?: string;
  paidAt: string;
  token: PaymentToken;
  tokenAmount: string;
  inrPerToken: number;
  quotedAt: string;
  explorerUrl?: string;
  /** Set whenever the server re-verified the payment. */
  verifiedAt?: string;
}

export type ExceptionCode =
  | 'underpaid'
  | 'wrong_token'
  | 'wrong_recipient'
  | 'late'
  | 'duplicate'
  | 'failed'
  | 'unknown';

export interface BillException {
  code: ExceptionCode;
  detail: string;
  signature?: string;
}

export interface Bill {
  id: string;
  number: string;
  clientName: string;
  clientNote: string;
  items: BillItem[];
  totalPaise: number;
  /** Signed price buffer in basis points (0–300); 0 when the bill has none. */
  bufferBps: number;
  createdAt: string;
  dueDate: string;
  receiveWallet: string;
  /** Unique Solana Pay reference for this bill. */
  reference: string;
  /** HMAC-signed link token: the only thing a client is sent. */
  linkToken: string | null;
  isDemo: boolean;
  payment: BillPayment | null;
  exception: BillException | null;
}

export type BillStatus = 'unpaid' | 'paid' | 'overdue' | 'exception';

/**
 * The signed quote a bill was presented at. It is kept in IndexedDB, keyed by
 * the bill's Solana Pay reference, and reused for later checks so a moving rate
 * cannot turn a verified payment into an underpayment.
 */
export interface KeptQuote {
  ref: string;
  quote: Quote;
  quoteToken: string;
  keptAt: string;
  /** Set once a check found a payment: from then on the figures are final. */
  settledAt: string | null;
}

/** A kept quote must belong to its own reference and look like a quote. */
export function isKeptQuote(value: unknown): value is KeptQuote {
  if (!value || typeof value !== 'object') return false;
  const kept = value as Partial<KeptQuote>;
  const quote = kept.quote as Partial<Quote> | undefined;
  if (typeof kept.ref !== 'string' || kept.ref.length === 0) return false;
  if (typeof kept.quoteToken !== 'string' || !kept.quoteToken.includes('.')) {
    return false;
  }
  if (!quote || typeof quote !== 'object') return false;
  return (
    quote.ref === kept.ref &&
    (quote.token === 'SOL' || quote.token === 'USDC') &&
    typeof quote.paise === 'number' &&
    Number.isSafeInteger(quote.paise) &&
    typeof quote.tokenAmount === 'string' &&
    quote.tokenAmount.length > 0 &&
    typeof quote.inrPerToken === 'number' &&
    Number.isFinite(quote.inrPerToken) &&
    typeof quote.quotedAt === 'string' &&
    typeof quote.expiresAt === 'string' &&
    (kept.settledAt === null || typeof kept.settledAt === 'string')
  );
}

/** View model for a bill that arrived from a signed link. */
export function billFromPayload(payload: BillPayload): Bill {
  return {
    id: payload.id,
    number: payload.number,
    clientName: payload.client,
    clientNote: payload.note,
    items: payload.items.map((item, index) => ({
      id: `${payload.id}-${index}`,
      description: item.description,
      quantity: item.quantity,
      unitPaise: item.unitPaise,
    })),
    totalPaise: payload.paise,
    bufferBps: payload.bufferBps,
    createdAt: new Date(payload.iat * 1000).toISOString(),
    dueDate: payload.due,
    receiveWallet: payload.wallet,
    reference: payload.ref,
    linkToken: null,
    isDemo: false,
    payment: null,
    exception: null,
  };
}

/**
 * A stored bill must look like a real bill. Demo bills and anything malformed
 * are refused, so imported or hand-edited storage cannot invent a payment.
 */
export function isStoredBill(value: unknown): value is Bill {
  if (!value || typeof value !== 'object') return false;
  const bill = value as Partial<Bill>;
  return (
    typeof bill.id === 'string' &&
    bill.id.length > 0 &&
    typeof bill.number === 'string' &&
    typeof bill.clientName === 'string' &&
    typeof bill.totalPaise === 'number' &&
    Number.isSafeInteger(bill.totalPaise) &&
    typeof bill.dueDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(bill.dueDate) &&
    typeof bill.receiveWallet === 'string' &&
    typeof bill.reference === 'string' &&
    Array.isArray(bill.items) &&
    bill.isDemo === false &&
    (bill.payment === null || typeof bill.payment === 'object') &&
    (bill.exception === null || typeof bill.exception === 'object')
  );
}

/** Parse a stored JSON string (or IndexedDB rows) into valid bills. */
export function parseStoredBills(raw: unknown): Bill[] {
  if (typeof raw === 'string') {
    try {
      return parseStoredBills(JSON.parse(raw));
    } catch {
      return [];
    }
  }
  if (!Array.isArray(raw)) return [];
  return raw.filter(isStoredBill).map((bill) => ({
    ...bill,
    // Bills written before signed links existed have no token.
    linkToken: typeof bill.linkToken === 'string' ? bill.linkToken : null,
    // Bills saved before the price buffer existed have none.
    bufferBps:
      typeof bill.bufferBps === 'number' && Number.isInteger(bill.bufferBps)
        ? bill.bufferBps
        : 0,
  }));
}

/**
 * Status is derived, never stored: a payment only counts when the server put a
 * verified chain record on the bill, and overdue is the due date plus the
 * absence of that record.
 */
export function billStatus(bill: Bill, now: Date = new Date()): BillStatus {
  // An exception always wins. A bill that failed verification must never read
  // as Paid, even if a payment record and an exception somehow coexist.
  if (bill.exception) return 'exception';
  if (bill.payment) return 'paid';
  return isPastDue(bill.dueDate, now) ? 'overdue' : 'unpaid';
}

export function billTotalPaise(bill: Bill): number {
  return bill.items.reduce(
    (total, item) => total + item.quantity * item.unitPaise,
    0,
  );
}

export type VerifiedPayment = BillPayment & { signature: string };

/**
 * A receipt exists only for a chain payment the server verified and put a
 * signature on. Demo payments and hand-edited records never qualify.
 */
export function verifiedPayment(bill: Bill): VerifiedPayment | null {
  const payment = bill.payment;
  if (!payment || payment.mode !== 'chain' || !payment.signature) return null;
  return payment as VerifiedPayment;
}

export type BillTotals = Record<BillStatus, { paise: number; count: number }>;

export function totalsByStatus(bills: Bill[], now: Date = new Date()): BillTotals {
  const totals: BillTotals = {
    unpaid: { paise: 0, count: 0 },
    paid: { paise: 0, count: 0 },
    overdue: { paise: 0, count: 0 },
    exception: { paise: 0, count: 0 },
  };
  for (const bill of bills) {
    const status = billStatus(bill, now);
    totals[status].paise += billTotalPaise(bill);
    totals[status].count += 1;
  }
  return totals;
}

export function nextBillNumber(bills: Bill[], now: Date = new Date()): string {
  const year = now.getFullYear().toString().slice(2);
  const prefix = `RI-${year}-`;
  const highest = bills
    .map((bill) => bill.number)
    .filter((number) => number.startsWith(prefix))
    .map((number) => Number.parseInt(number.slice(prefix.length), 10))
    .filter((value) => Number.isFinite(value))
    .reduce((max, value) => Math.max(max, value), 0);
  return `${prefix}${String(highest + 1).padStart(3, '0')}`;
}

/** Demo bills use deterministic, clearly synthetic addresses and references. */
function demoAddress(seed: number): string {
  const bytes = new Uint8Array(32);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = (seed * 37 + i * 11) % 256;
  }
  return base58Encode(bytes);
}

function demoItem(
  id: string,
  description: string,
  quantity: number,
  unitPaise: number,
): BillItem {
  return { id, description, quantity, unitPaise };
}

function demoBill(
  index: number,
  partial: Omit<
    Bill,
    | 'id'
    | 'reference'
    | 'receiveWallet'
    | 'isDemo'
    | 'createdAt'
    | 'linkToken'
    | 'bufferBps'
  > & {
    createdAt?: string;
  },
): Bill {
  return {
    ...partial,
    id: `demo-${index}`,
    reference: demoAddress(200 + index),
    receiveWallet: demoAddress(100 + index),
    linkToken: null,
    bufferBps: 0,
    isDemo: true,
    createdAt: partial.createdAt ?? new Date().toISOString(),
  };
}

/**
 * Sample bills for the judge demo. They are labelled in the UI and are never
 * written into the freelancer's real bill store.
 */
export function demoBills(now: Date = new Date()): Bill[] {
  const iso = now.toISOString();
  const daysAgo = (days: number) => {
    const date = new Date(now.getTime() - days * 86_400_000);
    return date.toISOString();
  };
  const day = (offset: number) => {
    const date = new Date(now.getTime() + offset * 86_400_000);
    return date.toISOString().slice(0, 10);
  };

  return [
    demoBill(1, {
      number: 'RI-26-101',
      clientName: 'Aarthi Design Co.',
      clientNote: 'Logo refresh + brand guide',
      items: [
        demoItem('i1', 'Logo refresh, 3 routes', 1, 1_250_000),
        demoItem('i2', 'Brand guide PDF', 1, 600_000),
      ],
      totalPaise: 1_850_000,
      createdAt: daysAgo(2),
      dueDate: day(6),
      payment: null,
      exception: null,
    }),
    demoBill(2, {
      number: 'RI-26-102',
      clientName: 'Kovai Coffee Roasters',
      clientNote: 'Packaging label design',
      items: [demoItem('i1', 'Label design, 2 SKUs', 2, 487_500)],
      totalPaise: 975_000,
      createdAt: daysAgo(12),
      dueDate: day(-5),
      payment: {
        mode: 'demo',
        paidAt: daysAgo(4),
        token: 'USDC',
        tokenAmount: '113.37',
        inrPerToken: 86.0,
        quotedAt: daysAgo(4),
      },
      exception: null,
    }),
    demoBill(3, {
      number: 'RI-26-103',
      clientName: 'Suresh Textiles',
      clientNote: 'Catalogue photography, 40 shots',
      items: [demoItem('i1', 'Catalogue photography', 40, 80_000)],
      totalPaise: 3_200_000,
      createdAt: daysAgo(30),
      dueDate: day(-14),
      payment: null,
      exception: null,
    }),
    demoBill(4, {
      number: 'RI-26-104',
      clientName: 'Nivetha Legal',
      clientNote: 'Brochure layout',
      items: [demoItem('i1', 'Brochure layout, 8 pages', 1, 620_000)],
      totalPaise: 620_000,
      createdAt: daysAgo(9),
      dueDate: day(-2),
      payment: null,
      exception: {
        code: 'underpaid',
        detail:
          'Sample exception: the transfer carried less than the quoted token amount.',
      },
    }),
    demoBill(5, {
      number: 'RI-26-105',
      clientName: 'Madurai Makers Club',
      clientNote: 'Workshop poster series',
      items: [demoItem('i1', 'Poster series, 3 posters', 3, 140_000)],
      totalPaise: 420_000,
      createdAt: iso,
      dueDate: day(11),
      payment: null,
      exception: null,
    }),
  ];
}

export const demoWalletForDisplay = demoAddress(99);
