import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { billStatus, demoBills, nextBillNumber } from './bills';
import type { Bill, BillException, BillItem, BillStatus } from './bills';
import {
  clearLegacyBills,
  deleteBillRecord,
  deleteKeptQuote,
  readBills,
  readLegacyBills,
  writeBill,
} from './db';
import { createSignedBill } from './api';
import type { PaymentStatus } from './api';

export interface NewBillInput {
  clientName: string;
  clientNote: string;
  items: BillItem[];
  dueDate: string;
  receiveWallet: string;
  /** Optional price buffer in basis points, signed into the bill. */
  bufferBps: number;
}

type StorageState = 'loading' | 'ready' | 'unavailable';

interface BillStore {
  bills: Bill[];
  visibleBills: Bill[];
  demoMode: boolean;
  setDemoMode: (on: boolean) => void;
  storage: StorageState;
  createBill: (input: NewBillInput) => Promise<Bill>;
  removeBill: (id: string) => Promise<void>;
  importBills: (incoming: Bill[]) => Promise<number>;
  applyServerPayment: (id: string, status: PaymentStatus) => Promise<void>;
  statusOf: (bill: Bill) => BillStatus;
}

const BillContext = createContext<BillStore | null>(null);

function newestFirst(bills: Bill[]): Bill[] {
  return [...bills].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

const KNOWN_EXCEPTIONS = new Set<BillException['code']>([
  'underpaid',
  'wrong_token',
  'wrong_recipient',
  'late',
  'duplicate',
  'failed',
  'unknown',
]);

/**
 * Bills live in IndexedDB on this device. Payment state is never computed here:
 * it is copied from a server response and can be re-checked at any time.
 */
export function BillProvider({ children }: { children: ReactNode }) {
  const [bills, setBills] = useState<Bill[]>([]);
  const [storage, setStorage] = useState<StorageState>('loading');
  const [demoMode, setDemoMode] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const stored = await readBills();
        if (cancelled) return;

        if (stored.length > 0) {
          setBills(newestFirst(stored));
        } else {
          const legacy = readLegacyBills();
          if (legacy.length > 0) {
            for (const bill of legacy) {
              await writeBill(bill);
            }
            clearLegacyBills();
            if (cancelled) return;
            setBills(newestFirst(legacy));
          }
        }
        if (!cancelled) setStorage('ready');
      } catch {
        if (!cancelled) setStorage('unavailable');
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback(async (bill: Bill) => {
    setBills((current) => newestFirst([bill, ...current.filter((entry) => entry.id !== bill.id)]));
    try {
      await writeBill(bill);
      setStorage('ready');
    } catch {
      setStorage('unavailable');
    }
  }, []);

  const createBill = useCallback(
    async (input: NewBillInput) => {
      const number = nextBillNumber(bills);
      // The signature, id and Solana Pay reference come from the server.
      const signed = await createSignedBill({
        number,
        client: input.clientName,
        note: input.clientNote,
        items: input.items.map((item) => ({
          description: item.description,
          quantity: item.quantity,
          unitPaise: item.unitPaise,
        })),
        due: input.dueDate,
        wallet: input.receiveWallet,
        bufferBps: input.bufferBps,
      });

      const bill: Bill = {
        id: signed.bill.id,
        number: signed.bill.number,
        clientName: signed.bill.client,
        clientNote: signed.bill.note,
        items: signed.bill.items.map((item, index) => ({
          id: `${signed.bill.id}-${index}`,
          description: item.description,
          quantity: item.quantity,
          unitPaise: item.unitPaise,
        })),
        totalPaise: signed.bill.paise,
        bufferBps: signed.bill.bufferBps,
        createdAt: new Date(signed.bill.iat * 1000).toISOString(),
        dueDate: signed.bill.due,
        receiveWallet: signed.bill.wallet,
        reference: signed.bill.ref,
        linkToken: signed.token,
        isDemo: false,
        payment: null,
        exception: null,
      };

      await persist(bill);
      return bill;
    },
    [bills, persist],
  );

  const applyServerPayment = useCallback(
    async (id: string, status: PaymentStatus) => {
      const target = bills.find((bill) => bill.id === id);
      if (!target) return;

      // A verified payment is final: a later check against a different quote
      // must never turn a paid bill back into unpaid or an exception.
      if (target.payment && status.status !== 'paid') return;

      const exception: BillException | null = status.exception
        ? {
            code: KNOWN_EXCEPTIONS.has(status.exception.code as BillException['code'])
              ? (status.exception.code as BillException['code'])
              : 'unknown',
            detail: status.exception.detail,
            signature: status.exception.signature,
          }
        : null;

      const updated: Bill = {
        ...target,
        payment: status.payment
          ? {
              mode: 'chain',
              signature: status.payment.signature,
              paidAt: status.payment.paidAt,
              token: status.payment.token,
              tokenAmount: status.payment.tokenAmount,
              inrPerToken: status.quote?.inrPerToken ?? 0,
              quotedAt: status.quote?.quotedAt ?? status.payment.paidAt,
              explorerUrl:
                status.payment.explorerUrl ??
                `https://explorer.solana.com/tx/${status.payment.signature}?cluster=devnet`,
              verifiedAt: status.checkedAt,
            }
          : null,
        exception,
      };

      await persist(updated);
    },
    [bills, persist],
  );

  const importBills = useCallback(async (incoming: Bill[]) => {
    const saved: Bill[] = [];
    for (const bill of incoming.filter((entry) => !entry.isDemo)) {
      try {
        await writeBill(bill);
        saved.push(bill);
      } catch {
        setStorage('unavailable');
        break;
      }
    }

    // Only bills that reached IndexedDB join the list: a write that failed
    // must not look imported until the next reload makes it vanish.
    if (saved.length > 0) {
      setBills((current) => {
        const byId = new Map(current.map((bill) => [bill.id, bill]));
        for (const bill of saved) byId.set(bill.id, bill);
        return newestFirst([...byId.values()]);
      });
    }
    return saved.length;
  }, []);

  const removeBill = useCallback(
    async (id: string) => {
      const target = bills.find((bill) => bill.id === id);
      setBills((current) => current.filter((bill) => bill.id !== id));
      try {
        await deleteBillRecord(id);
        if (target) await deleteKeptQuote(target.reference);
      } catch {
        setStorage('unavailable');
      }
    },
    [bills],
  );

  const statusOf = useCallback((bill: Bill) => billStatus(bill), []);

  const visibleBills = useMemo(
    () => (demoMode ? demoBills(new Date()) : bills),
    [demoMode, bills],
  );

  const value = useMemo<BillStore>(
    () => ({
      bills,
      visibleBills,
      demoMode,
      setDemoMode,
      storage,
      createBill,
      removeBill,
      importBills,
      applyServerPayment,
      statusOf,
    }),
    [
      bills,
      visibleBills,
      demoMode,
      storage,
      createBill,
      removeBill,
      importBills,
      applyServerPayment,
      statusOf,
    ],
  );

  return <BillContext.Provider value={value}>{children}</BillContext.Provider>;
}

export function useBills(): BillStore {
  const value = useContext(BillContext);
  if (!value) throw new Error('useBills must be used inside BillProvider');
  return value;
}
