import { isKeptQuote, parseStoredBills } from './bills';
import type { Bill, KeptQuote } from './bills';

const DB_NAME = 'rupee-invoice';
const DB_VERSION = 2;
const STORE = 'bills';
const QUOTES = 'paymentQuotes';

/** The key used by the first version of the app, kept only for migration. */
export const LEGACY_STORAGE_KEY = 'rupee-invoice.bills.v1';

export class StorageUnavailableError extends Error {
  constructor(message = 'This browser did not allow local storage.') {
    super(message);
    this.name = 'StorageUnavailableError';
  }
}

let databasePromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new StorageUnavailableError());
  }
  if (databasePromise) return databasePromise;

  databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (error) {
      reject(error instanceof Error ? error : new StorageUnavailableError());
      return;
    }

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE)) {
        const store = database.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt');
      }
      if (!database.objectStoreNames.contains(QUOTES)) {
        database.createObjectStore(QUOTES, { keyPath: 'ref' });
      }
    };

    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      resolve(database);
    };

    request.onerror = () => {
      reject(request.error ?? new StorageUnavailableError());
    };

    request.onblocked = () => {
      reject(
        new StorageUnavailableError(
          'Another tab is holding an older version of the bill database.',
        ),
      );
    };
  });

  // A failed open must not poison every later attempt.
  databasePromise.catch(() => {
    databasePromise = null;
  });

  return databasePromise;
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error('IndexedDB transaction failed'));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error('IndexedDB transaction aborted'));
  });
}

/**
 * Bills live in IndexedDB on this device: no account, no server database.
 * Every read is validated, so a hand-edited or half-written record cannot
 * become a bill the app trusts.
 */
export async function readBills(): Promise<Bill[]> {
  const database = await openDatabase();
  const transaction = database.transaction(STORE, 'readonly');
  // Attach completion handlers before awaiting the request: a transaction can
  // finish before a later .then would get a chance to listen.
  const done = transactionDone(transaction);
  const rows = await requestResult(transaction.objectStore(STORE).getAll());
  await done;
  return parseStoredBills(rows);
}

export async function writeBill(bill: Bill): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(STORE, 'readwrite');
  const done = transactionDone(transaction);
  transaction.objectStore(STORE).put(bill);
  await done;
}

export async function deleteBillRecord(id: string): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(STORE, 'readwrite');
  const done = transactionDone(transaction);
  transaction.objectStore(STORE).delete(id);
  await done;
}

/**
 * The signed quote a bill was presented at, keyed by its Solana Pay reference.
 * The pay page reuses it instead of asking for a new rate, so a check compares
 * devnet with the figures a payment was actually made against.
 */
export async function readKeptQuote(ref: string): Promise<KeptQuote | null> {
  const database = await openDatabase();
  const transaction = database.transaction(QUOTES, 'readonly');
  const done = transactionDone(transaction);
  const row = await requestResult(transaction.objectStore(QUOTES).get(ref));
  await done;
  return isKeptQuote(row) ? row : null;
}

export async function writeKeptQuote(kept: KeptQuote): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(QUOTES, 'readwrite');
  const done = transactionDone(transaction);
  transaction.objectStore(QUOTES).put(kept);
  await done;
}

export async function deleteKeptQuote(ref: string): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(QUOTES, 'readwrite');
  const done = transactionDone(transaction);
  transaction.objectStore(QUOTES).delete(ref);
  await done;
}

/** Bills written by the localStorage build, imported once on first load. */
export function readLegacyBills(): Bill[] {
  try {
    return parseStoredBills(window.localStorage.getItem(LEGACY_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function clearLegacyBills(): void {
  try {
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Nothing to clean up if storage is unavailable.
  }
}
