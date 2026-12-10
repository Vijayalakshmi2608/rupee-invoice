import { describe, expect, it } from 'vitest';
import {
  BACKUP_APP,
  BACKUP_VERSION,
  exportBillsJson,
  parseBackup,
} from '../../src/lib/backup';
import type { Bill } from '../../src/lib/bills';

const NOW = new Date('2026-12-06T10:00:00.000Z');

function bill(overrides: Partial<Bill> = {}): Bill {
  return {
    id: 'bill-1',
    number: 'RI-26-001',
    clientName: 'Aarthi Design Co.',
    clientNote: 'Logo refresh',
    items: [
      { id: 'a', description: 'Logo refresh', quantity: 1, unitPaise: 1_850_000 },
    ],
    totalPaise: 1_850_000,
    bufferBps: 0,
    createdAt: NOW.toISOString(),
    dueDate: '2026-12-20',
    receiveWallet: '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU',
    reference: 'ref-1',
    linkToken: 'payload.signature',
    isDemo: false,
    payment: null,
    exception: null,
    ...overrides,
  };
}

describe('backup export', () => {
  it('writes an app-marked file and leaves demo bills out', () => {
    const json = exportBillsJson(
      [bill(), bill({ id: 'demo-1', isDemo: true })],
      NOW,
    );
    const file = JSON.parse(json) as Record<string, unknown>;
    expect(file.app).toBe(BACKUP_APP);
    expect(file.version).toBe(BACKUP_VERSION);
    expect(file.exportedAt).toBe(NOW.toISOString());
    expect((file.bills as unknown[]).length).toBe(1);
  });

  it('round-trips a real bill with its signed link and payment', () => {
    const paid = bill({
      payment: {
        mode: 'chain',
        signature: '5' + 'x'.repeat(80),
        paidAt: NOW.toISOString(),
        token: 'USDC',
        tokenAmount: '199.053153',
        inrPerToken: 92.94,
        quotedAt: NOW.toISOString(),
        explorerUrl: 'https://explorer.solana.com/tx/5x?cluster=devnet',
      },
    });
    const parsed = parseBackup(exportBillsJson([paid], NOW));
    if ('error' in parsed) throw new Error(parsed.error);
    expect(parsed.bills[0]?.id).toBe('bill-1');
    expect(parsed.bills[0]?.payment?.signature).toBe(paid.payment?.signature);
    expect(parsed.bills[0]?.linkToken).toBe('payload.signature');
  });
});

describe('backup import', () => {
  it('refuses malformed JSON and foreign files', () => {
    expect(parseBackup('{not json')).toEqual({ error: 'invalid_json' });
    expect(parseBackup('[]')).toEqual({ error: 'not_backup' });
    expect(
      parseBackup(JSON.stringify({ app: 'other-app', version: 1, bills: [] })),
    ).toEqual({ error: 'not_backup' });
    expect(
      parseBackup(JSON.stringify({ app: BACKUP_APP, version: 1, bills: 'none' })),
    ).toEqual({ error: 'no_bills' });
  });

  it('refuses another format version', () => {
    expect(
      parseBackup(JSON.stringify({ app: BACKUP_APP, version: 99, bills: [] })),
    ).toEqual({ error: 'version' });
  });

  it('drops rows that are not safe bills and counts them', () => {
    const text = JSON.stringify({
      app: BACKUP_APP,
      version: BACKUP_VERSION,
      exportedAt: NOW.toISOString(),
      bills: [bill(), { id: 'x' }, null, 42],
    });
    const parsed = parseBackup(text);
    if ('error' in parsed) throw new Error(parsed.error);
    expect(parsed.bills).toHaveLength(1);
    expect(parsed.skipped).toBe(3);
  });

  it('never imports a demo bill as a real one', () => {
    const text = JSON.stringify({
      app: BACKUP_APP,
      version: BACKUP_VERSION,
      exportedAt: NOW.toISOString(),
      bills: [bill({ isDemo: true })],
    });
    const parsed = parseBackup(text);
    if ('error' in parsed) throw new Error(parsed.error);
    expect(parsed.bills).toHaveLength(0);
    expect(parsed.skipped).toBe(1);
  });

  it('refuses a bill with an unsafe total', () => {
    const text = JSON.stringify({
      app: BACKUP_APP,
      version: BACKUP_VERSION,
      exportedAt: NOW.toISOString(),
      bills: [bill({ totalPaise: 12.5 })],
    });
    const parsed = parseBackup(text);
    if ('error' in parsed) throw new Error(parsed.error);
    expect(parsed.bills).toHaveLength(0);
  });
});
