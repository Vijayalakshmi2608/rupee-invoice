/**
 * The bill that travels in a pay link. It is compact, signed server-side, and
 * contains exactly what a client needs: what is being billed, in rupees, to
 * which devnet wallet, against which Solana Pay reference.
 */

export interface BillItem {
  description: string;
  quantity: number;
  unitPaise: number;
}

export interface BillPayload {
  v: 1;
  id: string;
  number: string;
  client: string;
  note: string;
  items: BillItem[];
  /** Total in paise. The server recomputes it and rejects a mismatch. */
  paise: number;
  /**
   * Optional price buffer in basis points (0–300), signed with the bill. It is
   * applied to the quote so the quoted amount covers a small rate move.
   */
  bufferBps: number;
  /** Due date, YYYY-MM-DD. */
  due: string;
  /** Receiving devnet wallet. */
  wallet: string;
  /** Unique Solana Pay reference for this bill. */
  ref: string;
  /** Created at, epoch seconds. */
  iat: number;
}

export const MAX_BILL_ITEMS = 8;
export const MAX_BILL_PAISE = 100_000_000_000; // ₹10 crore
export const MAX_BILL_AGE_DAYS = 730;

/** The buffer is capped at 3%, so it can never become a hidden surcharge. */
export const MAX_BUFFER_BPS = 300;

/** Read a buffer from untrusted input: a whole number of basis points, 0–300. */
export function parseBufferBps(value: unknown): number | null {
  if (value === undefined || value === null) return 0;
  // Only a real number counts: a string could hide a different value once the
  // bill is signed, so it is refused rather than coerced.
  if (typeof value !== 'number') return null;
  if (!Number.isInteger(value) || value < 0 || value > MAX_BUFFER_BPS) return null;
  return value;
}

/** The amount a client is asked to pay: the bill plus its signed buffer. */
export function bufferedPaise(paise: number, bufferBps: number): number {
  const bps = Number.isInteger(bufferBps) ? bufferBps : 0;
  if (bps <= 0) return paise;
  return paise + Math.round((paise * bps) / 10_000);
}

export function itemsTotalPaise(items: BillItem[]): number {
  return items.reduce(
    (total, item) => total + Math.round(item.quantity * item.unitPaise),
    0,
  );
}

export interface BillParseResult {
  bill: BillPayload;
}

function fail(message: string): { error: string } {
  return { error: message };
}

function isPlainText(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= max;
}

/**
 * Validate a draft bill coming from the browser. The receiving wallet is
 * checked for shape only here; base58 decoding happens through the shared
 * wallet validator on the client and again in the handler.
 */
export function parseBillDraft(input: unknown): BillParseResult | { error: string } {
  if (!input || typeof input !== 'object') return fail('A bill draft is required.');
  const draft = input as Record<string, unknown>;

  // The server owns the bill id and reference; a draft may leave the id empty.
  if (draft.id !== undefined && typeof draft.id !== 'string') {
    return fail('A bill id must be a string.');
  }
  if (typeof draft.id === 'string' && draft.id.length > 80) {
    return fail('A bill id is too long.');
  }
  if (!isPlainText(draft.number, 24)) return fail('A bill number is required.');
  if (!isPlainText(draft.client, 120)) return fail('A client name is required.');
  const note = typeof draft.note === 'string' ? draft.note.slice(0, 200) : '';

  const bufferBps = parseBufferBps(draft.bufferBps);
  if (bufferBps === null) {
    return fail(`The price buffer must be between 0 and ${MAX_BUFFER_BPS / 100}%.`);
  }

  if (typeof draft.due !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(draft.due)) {
    return fail('The due date must be YYYY-MM-DD.');
  }
  if (typeof draft.wallet !== 'string' || draft.wallet.length === 0) {
    return fail('A receiving wallet is required.');
  }
  if (!Array.isArray(draft.items) || draft.items.length === 0) {
    return fail('A bill needs at least one line item.');
  }
  if (draft.items.length > MAX_BILL_ITEMS) {
    return fail(`A bill can have at most ${MAX_BILL_ITEMS} line items.`);
  }

  const items: BillItem[] = [];
  for (const raw of draft.items) {
    if (!raw || typeof raw !== 'object') return fail('A line item is malformed.');
    const item = raw as Record<string, unknown>;
    const description =
      typeof item.description === 'string' ? item.description.trim() : '';
    const quantity = Number(item.quantity);
    const unitPaise = Number(item.unitPaise);
    if (description === '' || description.length > 160) {
      return fail('Every line item needs a description of at most 160 characters.');
    }
    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 10_000) {
      return fail('Every line item needs a whole quantity above zero.');
    }
    if (!Number.isSafeInteger(unitPaise) || unitPaise <= 0) {
      return fail('Every line item needs an amount above ₹0.');
    }
    items.push({ description, quantity, unitPaise });
  }

  const paise = itemsTotalPaise(items);
  if (paise <= 0) return fail('The bill total must be above zero.');
  if (paise > MAX_BILL_PAISE) return fail('That amount is above the ₹10 crore ceiling.');

  return {
    bill: {
      v: 1,
      id: typeof draft.id === 'string' ? draft.id : '',
      number: draft.number,
      client: draft.client.trim(),
      note,
      items,
      paise,
      bufferBps,
      due: draft.due,
      wallet: draft.wallet.trim(),
      ref: typeof draft.ref === 'string' ? draft.ref : '',
      iat: typeof draft.iat === 'number' ? draft.iat : 0,
    },
  };
}

function isBillPayload(value: Record<string, unknown>): value is Record<string, unknown> & BillPayload {
  const items = value.items;
  return (
    value.v === 1 &&
    typeof value.id === 'string' &&
    typeof value.number === 'string' &&
    typeof value.client === 'string' &&
    typeof value.note === 'string' &&
    typeof value.paise === 'number' &&
    Number.isSafeInteger(value.paise) &&
    typeof value.due === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value.due) &&
    typeof value.wallet === 'string' &&
    typeof value.ref === 'string' &&
    typeof value.iat === 'number' &&
    // Links made before the buffer existed have none; a present one is 0–300.
    (value.bufferBps === undefined ||
      parseBufferBps(value.bufferBps) !== null) &&
    Array.isArray(items) &&
    items.every(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof (item as BillItem).description === 'string' &&
        typeof (item as BillItem).quantity === 'number' &&
        typeof (item as BillItem).unitPaise === 'number',
    )
  );
}

/** Turn a verified token payload into a bill, or null if it is not a bill. */
export function readBillPayload(payload: Record<string, unknown>): BillPayload | null {
  if (!isBillPayload(payload)) return null;
  // A signed payload that disagrees with its own line items is refused.
  if (itemsTotalPaise(payload.items) !== payload.paise) return null;
  return {
    v: 1,
    id: payload.id,
    number: payload.number,
    client: payload.client,
    note: payload.note,
    items: payload.items.map((item) => ({
      description: item.description,
      quantity: item.quantity,
      unitPaise: item.unitPaise,
    })),
    paise: payload.paise,
    bufferBps: parseBufferBps(payload.bufferBps) ?? 0,
    due: payload.due,
    wallet: payload.wallet,
    ref: payload.ref,
    iat: payload.iat,
  };
}
