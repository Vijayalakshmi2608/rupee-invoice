import { describe, expect, it } from 'vitest';
import { address, createSolanaRpc } from '@solana/kit';
import {
  analyseTransaction,
  decidePayment,
  SolanaChainReader,
} from '../../server/_lib/chain';
import { DEFAULT_DEVNET_RPC, USDC_DEVNET_MINT } from '../../shared/tokens';

/**
 * Real devnet data, no fixtures and no mocked RPC. The devnet faucet no longer
 * airdrops to arbitrary keys, so the test reads genuine USDC transfers that are
 * already on chain and runs the production analyser and decision on them.
 *
 * Skipped unless SOLANA_LIVE=1.
 */
const live = process.env.SOLANA_LIVE === '1';
const rpcUrl = process.env.SOLANA_RPC_URL ?? DEFAULT_DEVNET_RPC;

interface ParsedTx {
  slot: number;
  blockTime: number | null;
  meta: {
    err: unknown;
    preTokenBalances?: { mint: string; owner?: string; uiTokenAmount?: { amount?: string; decimals?: number } }[];
    postTokenBalances?: { mint: string; owner?: string; uiTokenAmount?: { amount?: string; decimals?: number } }[];
  } | null;
  transaction: { signatures: string[]; message: { accountKeys: { pubkey: string }[] } };
}

/** Find a real USDC credit on devnet: transaction, recipient and base units. */
async function findRealCredit(rpc: ReturnType<typeof createSolanaRpc>) {
  const signatures = await rpc
    .getSignaturesForAddress(address(USDC_DEVNET_MINT), { limit: 25 })
    .send();

  for (const info of signatures) {
    if (info.err) continue;
    let parsed: ParsedTx | null = null;
    for (let attempt = 0; attempt < 3 && !parsed; attempt += 1) {
      try {
        parsed = (await rpc
          .getTransaction(info.signature, {
            encoding: 'jsonParsed',
            maxSupportedTransactionVersion: 0,
          })
          .send()) as unknown as ParsedTx | null;
      } catch {
        // The public endpoint rate-limits bursts; retry the same signature.
        await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
      }
    }
    if (!parsed?.meta) continue;

    const owners = new Set(
      (parsed.meta.postTokenBalances ?? [])
        .map((balance) => balance.owner)
        .filter((owner): owner is string => typeof owner === 'string'),
    );

    for (const owner of owners) {
      const sum = (rows?: { mint?: string; owner?: string; uiTokenAmount?: { amount?: string } }[]) =>
        (rows ?? [])
          .filter((row) => row.owner === owner && row.mint === USDC_DEVNET_MINT)
          .reduce((acc, row) => acc + Number(row.uiTokenAmount?.amount ?? '0'), 0);
      const delta = sum(parsed.meta.postTokenBalances) - sum(parsed.meta.preTokenBalances);
      if (delta > 0) return { parsed, owner, baseUnits: delta };
    }
  }
  return null;
}

describe.skipIf(!live)('live devnet verification', () => {
  it(
    'parses a real USDC transfer and judges it against a quote',
    async () => {
      const rpc = createSolanaRpc(rpcUrl);
      const real = await findRealCredit(rpc);
      expect(real, 'devnet must have a recent USDC transfer').toBeTruthy();
      const { parsed, owner, baseUnits } = real as NonNullable<typeof real>;

      const transfer = analyseTransaction(parsed, owner, USDC_DEVNET_MINT);
      console.log(
        'real devnet transfer',
        transfer.signature,
        'owner',
        owner,
        'baseUnits',
        baseUnits,
        'at',
        transfer.blockTime ? new Date(transfer.blockTime * 1000).toISOString() : 'unknown',
      );

      expect(transfer.failed).toBe(false);
      expect(transfer.referencePresent).toBe(true);
      const credit = transfer.tokenCredits.find((entry) => entry.mint === USDC_DEVNET_MINT);
      expect(credit?.baseUnits).toBeGreaterThanOrEqual(baseUnits);

      const paid = decidePayment({
        transfers: [transfer],
        quote: { token: 'USDC', baseUnits: BigInt(baseUnits), amount: (baseUnits / 1_000_000).toString() },
        wallet: owner,
        dueDate: '2099-01-01',
      });
      console.log('decision on real data:', paid.status, paid.payment?.tokenAmount);
      expect(paid.status).toBe('paid');
      expect(paid.payment?.signature).toBe(transfer.signature);

      const short = decidePayment({
        transfers: [transfer],
        quote: { token: 'USDC', baseUnits: BigInt(baseUnits) + 1n, amount: 'one unit more' },
        wallet: owner,
        dueDate: '2099-01-01',
      });
      expect(short.exception?.code).toBe('underpaid');

      // The same transaction analysed for a wallet that is not the recipient:
      // exactly what the endpoint does when a bill names someone else.
      const strangerWallet = '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin';
      const stranger = decidePayment({
        transfers: [analyseTransaction(parsed, strangerWallet, USDC_DEVNET_MINT)],
        quote: { token: 'USDC', baseUnits: 1n, amount: '0.000001' },
        wallet: strangerWallet,
        dueDate: '2099-01-01',
      });
      expect(stranger.exception?.code).toBe('wrong_recipient');
    },
    120_000,
  );

  it(
    'reads devnet signatures through the production chain reader',
    async () => {
      const rpc = createSolanaRpc(rpcUrl);
      const real = await findRealCredit(rpc);
      expect(real).toBeTruthy();
      const owner = (real as NonNullable<typeof real>).owner;

      const reader = new SolanaChainReader(rpcUrl);
      const transfers = await reader.transfersForReference(USDC_DEVNET_MINT, owner);
      console.log('reader saw', transfers.length, 'transfers for the reference');
      expect(Array.isArray(transfers)).toBe(true);
      for (const transfer of transfers) {
        expect(transfer.signature.length).toBeGreaterThan(60);
        expect(transfer.referencePresent).toBe(true);
      }
    },
    120_000,
  );
});
