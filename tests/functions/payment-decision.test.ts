import { describe, expect, it } from 'vitest';
import { analyseTransaction, decidePayment } from '../../server/_lib/chain';
import type { ChainTransfer } from '../../server/_lib/chain';
import { USDC_DEVNET_MINT } from '../../shared/tokens';

const WALLET = '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin';
const OTHER_WALLET = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';
const QUOTE = { token: 'USDC' as const, baseUnits: 199_053_153n, amount: '199.053153' };

function transfer(overrides: Partial<ChainTransfer> = {}): ChainTransfer {
  return {
    signature: 'sig-1',
    slot: 1,
    blockTime: Math.floor(new Date('2026-12-10T10:00:00Z').getTime() / 1000),
    failed: false,
    solLamportsToRecipient: 0,
    tokenCredits: [
      { mint: USDC_DEVNET_MINT, baseUnits: 199_053_153, decimals: 6 },
    ],
    referencePresent: true,
    ...overrides,
  };
}

describe('decidePayment', () => {
  it('is unpaid when the chain has nothing for the reference', () => {
    const decision = decidePayment({
      transfers: [],
      quote: QUOTE,
      wallet: WALLET,
      dueDate: '2026-12-20',
    });
    expect(decision.status).toBe('unpaid');
    expect(decision.payment).toBeNull();
    expect(decision.exception).toBeNull();
  });

  it('marks a matching USDC transfer paid with the observed amount', () => {
    const decision = decidePayment({
      transfers: [transfer()],
      quote: QUOTE,
      wallet: WALLET,
      dueDate: '2026-12-20',
    });
    expect(decision.status).toBe('paid');
    expect(decision.payment?.tokenAmount).toBe('199.053153');
    expect(decision.payment?.signature).toBe('sig-1');
    expect(decision.payment?.explorerUrl).toContain('cluster=devnet');
  });

  it('accepts an overpayment', () => {
    const decision = decidePayment({
      transfers: [
        transfer({
          tokenCredits: [
            { mint: USDC_DEVNET_MINT, baseUnits: 200_000_000, decimals: 6 },
          ],
        }),
      ],
      quote: QUOTE,
      wallet: WALLET,
      dueDate: '2026-12-20',
    });
    expect(decision.status).toBe('paid');
    expect(decision.payment?.tokenAmount).toBe('200');
  });

  it('never marks an underpayment paid', () => {
    const decision = decidePayment({
      transfers: [
        transfer({
          tokenCredits: [{ mint: USDC_DEVNET_MINT, baseUnits: 150_000_000, decimals: 6 }],
        }),
      ],
      quote: QUOTE,
      wallet: WALLET,
      dueDate: '2026-12-20',
    });
    expect(decision.status).toBe('exception');
    expect(decision.payment).toBeNull();
    expect(decision.exception?.code).toBe('underpaid');
    expect(decision.exception?.detail).toContain('150');
  });

  it('flags a wrong-token transfer', () => {
    const decision = decidePayment({
      transfers: [
        transfer({
          tokenCredits: [
            { mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', baseUnits: 500_000_000, decimals: 6 },
          ],
        }),
      ],
      quote: QUOTE,
      wallet: WALLET,
      dueDate: '2026-12-20',
    });
    expect(decision.status).toBe('exception');
    expect(decision.exception?.code).toBe('wrong_token');
  });

  it('flags a transfer that did not credit the bill wallet', () => {
    const decision = decidePayment({
      transfers: [transfer({ tokenCredits: [], solLamportsToRecipient: 0 })],
      quote: QUOTE,
      wallet: WALLET,
      dueDate: '2026-12-20',
    });
    expect(decision.status).toBe('exception');
    expect(decision.exception?.code).toBe('wrong_recipient');
    expect(decision.exception?.detail).toContain(WALLET.slice(0, 4));
  });

  it('flags duplicate payments instead of picking one', () => {
    const decision = decidePayment({
      transfers: [transfer(), transfer({ signature: 'sig-2' })],
      quote: QUOTE,
      wallet: WALLET,
      dueDate: '2026-12-20',
    });
    expect(decision.status).toBe('exception');
    expect(decision.exception?.code).toBe('duplicate');
    expect(decision.exception?.detail).toContain('2');
  });

  it('flags a failed transaction', () => {
    const decision = decidePayment({
      transfers: [transfer({ failed: true })],
      quote: QUOTE,
      wallet: WALLET,
      dueDate: '2026-12-20',
    });
    expect(decision.status).toBe('exception');
    expect(decision.exception?.code).toBe('failed');
  });

  it('flags a payment that arrived after the due date', () => {
    const decision = decidePayment({
      transfers: [
        transfer({
          blockTime: Math.floor(new Date('2026-12-25T10:00:00Z').getTime() / 1000),
        }),
      ],
      quote: QUOTE,
      wallet: WALLET,
      dueDate: '2026-12-20',
    });
    expect(decision.status).toBe('exception');
    expect(decision.exception?.code).toBe('late');
    expect(decision.payment).toBeNull();
  });

  it('refuses to call a transfer paid without a signed quote', () => {
    const decision = decidePayment({
      transfers: [transfer()],
      quote: null,
      wallet: WALLET,
      dueDate: '2026-12-20',
    });
    expect(decision.status).toBe('exception');
    expect(decision.exception?.code).toBe('unknown');
  });

  it('handles SOL in lamports', () => {
    const decision = decidePayment({
      transfers: [
        transfer({
          tokenCredits: [],
          solLamportsToRecipient: 3_368_972_000,
        }),
      ],
      quote: { token: 'SOL', baseUnits: 3_368_972_000n, amount: '3.368972' },
      wallet: WALLET,
      dueDate: '2026-12-20',
    });
    expect(decision.status).toBe('paid');
    expect(decision.payment?.tokenAmount).toBe('3.368972');
    expect(decision.payment?.token).toBe('SOL');
  });

  it('treats a hundredth of a lamport short as underpaid', () => {
    const decision = decidePayment({
      transfers: [
        transfer({ tokenCredits: [], solLamportsToRecipient: 3_368_971_999 }),
      ],
      quote: { token: 'SOL', baseUnits: 3_368_972_000n, amount: '3.368972' },
      wallet: WALLET,
      dueDate: '2026-12-20',
    });
    expect(decision.exception?.code).toBe('underpaid');
  });
});

describe('analyseTransaction', () => {
  const parsed = {
    slot: 42,
    blockTime: 1_765_000_000,
    meta: {
      err: null,
      accountKeys: ['sender', WALLET, 'ref-key'],
      preBalances: [1_000_000_000, 500_000_000, 0],
      postBalances: [900_000_000, 600_000_000, 0],
      preTokenBalances: [
        { mint: USDC_DEVNET_MINT, owner: WALLET, uiTokenAmount: { amount: '100', decimals: 6 } },
      ],
      postTokenBalances: [
        { mint: USDC_DEVNET_MINT, owner: WALLET, uiTokenAmount: { amount: '300', decimals: 6 } },
      ],
    },
    transaction: {
      signatures: ['sig-analyse'],
      message: {
        accountKeys: [{ pubkey: 'sender' }, { pubkey: WALLET }, { pubkey: 'ref-key' }],
      },
    },
  };

  it('measures what actually moved', () => {
    const transfer = analyseTransaction(parsed, WALLET, 'ref-key');
    expect(transfer.solLamportsToRecipient).toBe(100_000_000);
    expect(transfer.tokenCredits).toEqual([
      { mint: USDC_DEVNET_MINT, baseUnits: 200, decimals: 6 },
    ]);
    expect(transfer.referencePresent).toBe(true);
    expect(transfer.failed).toBe(false);
    expect(transfer.signature).toBe('sig-analyse');
  });

  it('never reports a net debit as a payment', () => {
    const debit = {
      ...parsed,
      meta: {
        ...parsed.meta,
        preBalances: [0, 500_000_000, 0],
        postBalances: [0, 400_000_000, 0],
      },
    };
    expect(analyseTransaction(debit, WALLET, 'ref-key').solLamportsToRecipient).toBe(0);
  });

  it('ignores token balances owned by other wallets', () => {
    const other = {
      ...parsed,
      meta: {
        ...parsed.meta,
        postTokenBalances: [
          { mint: USDC_DEVNET_MINT, owner: OTHER_WALLET, uiTokenAmount: { amount: '999', decimals: 6 } },
        ],
        preTokenBalances: [],
      },
    };
    expect(analyseTransaction(other, WALLET, 'ref-key').tokenCredits).toEqual([]);
  });

  it('records a failure and a missing reference', () => {
    const failed = {
      ...parsed,
      meta: { ...parsed.meta, err: { InstructionError: [0, 'Custom'] } },
    };
    const transfer = analyseTransaction(failed, WALLET, 'not-there');
    expect(transfer.failed).toBe(true);
    expect(transfer.referencePresent).toBe(false);
  });
});
