import type { Bill } from './bills';
import { parseStoredBills } from './bills';

/**
 * Backup format for the bills on this device. Export writes real bills only —
 * demo samples are not the user’s data — and import validates every row with
 * the same rule IndexedDB reads use, so a hand-edited file cannot invent a
 * payment.
 */

export const BACKUP_APP = 'rupee-invoice';
export const BACKUP_VERSION = 1;

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  bills: Bill[];
}

export interface BackupResult {
  bills: Bill[];
  skipped: number;
}

/** Codes rather than sentences: Settings translates them for the reader. */
export type BackupError = 'invalid_json' | 'not_backup' | 'version' | 'no_bills';

export function exportBillsJson(bills: Bill[], now: Date = new Date()): string {
  const file: BackupFile = {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    bills: bills.filter((bill) => !bill.isDemo),
  };
  return JSON.stringify(file, null, 2);
}

export function parseBackup(text: string): BackupResult | { error: BackupError } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { error: 'invalid_json' };
  }
  if (!data || typeof data !== 'object') return { error: 'not_backup' };

  const record = data as Record<string, unknown>;
  if (record.app !== BACKUP_APP) return { error: 'not_backup' };
  if (record.version !== BACKUP_VERSION) return { error: 'version' };
  if (!Array.isArray(record.bills)) return { error: 'no_bills' };

  const bills = parseStoredBills(record.bills);
  return { bills, skipped: record.bills.length - bills.length };
}
