import { address, createSolanaRpc } from '@solana/kit';
import type { Signature } from '@solana/kit';
import type { QuoteToken } from '../../shared/quote.js';
import { baseUnitsToAmount } from '../../shared/quote.js';
import { DEFAULT_DEVNET_RPC, USDC_DEVNET_MINT } from '../../shared/tokens.js';

/**
 * Reading the chain is deliberately separated from deciding what the chain
 * means: `decidePayment` is pure and every exception case is covered in tests,
 * while `SolanaChainReader` is the only code that talks to RPC.
 */

export interface ChainTransfer {
  signature: string;
  slot: number;
  blockTime: number | null;
  failed: boolean;
  /** Lamports credited to the bill wallet in this transaction. */
  solLamportsToRecipient: number;
  /** Token credits to the bill wallet, per mint, in base units. */
  tokenCredits: { mint: string; baseUnits: number; decimals: number }[];
  /** True when the bill's reference appears in the transaction's accounts. */
  referencePresent: boolean;
}

export interface ChainReader {
  transfersForReference(
    reference: string,
    wallet: string,
  ): Promise<ChainTransfer[]>;
}

interface ParsedTokenBalance {
  mint: string;
  owner?: string;
  uiTokenAmount?: { amount?: string; decimals?: number };
}

// kit's jsonParsed codec hands back bigint for slot, blockTime and lamport
// balances; everything is narrowed to number before it reaches the decision.
interface ParsedTransaction {
  slot: number | bigint;
  blockTime: number | bigint | null;
  meta: {
    err: unknown;
    preBalances?: (number | bigint)[];
    postBalances?: (number | bigint)[];
    preTokenBalances?: ParsedTokenBalance[];
    postTokenBalances?: ParsedTokenBalance[];
    accountKeys?: (string | { pubkey: string })[];
  } | null;
  transaction: {
    signatures: string[];
    message: { accountKeys: (string | { pubkey: string })[] };
  };
}

function accountKey(entry: string | { pubkey: string }): string {
  return typeof entry === 'string' ? entry : entry.pubkey;
}

function sumTokenCredits(
  parsed: ParsedTransaction,
  wallet: string,
): { mint: string; baseUnits: number; decimals: number }[] {
  const byMint = new Map<string, { baseUnits: number; decimals: number }>();

  const add = (balances: ParsedTokenBalance[] | undefined, sign: 1 | -1) => {
    for (const balance of balances ?? []) {
      if (balance.owner !== wallet) continue;
      const amount = Number(balance.uiTokenAmount?.amount ?? '0');
      if (!Number.isFinite(amount)) continue;
      const current = byMint.get(balance.mint) ?? {
        baseUnits: 0,
        decimals: balance.uiTokenAmount?.decimals ?? 0,
      };
      current.baseUnits += sign * amount;
      byMint.set(balance.mint, current);
    }
  };

  add(parsed.meta?.preTokenBalances, -1);
  add(parsed.meta?.postTokenBalances, 1);

  return [...byMint.entries()]
    .filter(([, value]) => value.baseUnits !== 0)
    .map(([mint, value]) => ({ mint, ...value }));
}

/**
 * Exported for tests: turn a parsed devnet transaction into the numbers the
 * decision function needs. Nothing here trusts instruction ordering; balances
 * are what actually moved.
 */
export function analyseTransaction(
  parsed: ParsedTransaction,
  wallet: string,
  reference: string,
): ChainTransfer {
  const keys = (parsed.transaction.message.accountKeys ?? []).map(accountKey);
  const index = keys.indexOf(wallet);
  const pre = index >= 0 ? Number(parsed.meta?.preBalances?.[index] ?? 0) : 0;
  const post = index >= 0 ? Number(parsed.meta?.postBalances?.[index] ?? 0) : 0;

  return {
    signature: parsed.transaction.signatures[0] ?? '',
    slot: Number(parsed.slot),
    blockTime:
      parsed.blockTime === null || parsed.blockTime === undefined
        ? null
        : Number(parsed.blockTime),
    failed: Boolean(parsed.meta?.err),
    // A wallet that also paid the fee can show a net debit; a debit is never a
    // payment.
    solLamportsToRecipient: Math.max(0, post - pre),
    tokenCredits: sumTokenCredits(parsed, wallet),
    referencePresent: keys.includes(reference),
  };
}

export type ChainFailureReason = 'timeout' | 'blocked' | 'unreachable';

export class ChainUnavailableError extends Error {
  reason: ChainFailureReason;

  constructor(
    message = 'The Solana devnet RPC did not answer.',
    reason: ChainFailureReason = 'unreachable',
  ) {
    super(message);
    this.name = 'ChainUnavailableError';
    this.reason = reason;
  }
}

/** HTTP 403 means this deployment’s egress is not allowed by the RPC host. */
function isForbidden(error: unknown): boolean {
  const text = error instanceof Error ? `${error.message} ${String(error.cause ?? '')}` : '';
  const status = (error as { context?: { httpStatus?: number } } | null)?.context
    ?.httpStatus;
  return status === 403 || /\b403\b/.test(text);
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new ChainUnavailableError()), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export class SolanaChainReader implements ChainReader {
  private rpc: ReturnType<typeof createSolanaRpc>;

  constructor(rpcUrl: string = DEFAULT_DEVNET_RPC) {
    this.rpc = createSolanaRpc(rpcUrl);
  }

  async transfersForReference(
    reference: string,
    wallet: string,
  ): Promise<ChainTransfer[]> {
    let signatures: readonly { signature: string }[];
    try {
      signatures = await withTimeout(
        this.rpc
          .getSignaturesForAddress(address(reference), { limit: 10 })
          .send(),
        8_000,
      );
    } catch (error) {
      if (error instanceof ChainUnavailableError) throw error;
      if (isForbidden(error)) {
        throw new ChainUnavailableError(
          'The devnet RPC refused requests from this deployment (HTTP 403).',
          'blocked',
        );
      }
      throw new ChainUnavailableError();
    }

    const transfers: ChainTransfer[] = [];
    for (const info of signatures) {
      try {
        const parsed = (await withTimeout(
          this.rpc
            .getTransaction(info.signature as Signature, {
              encoding: 'jsonParsed',
              maxSupportedTransactionVersion: 0,
              commitment: 'confirmed',
            })
            .send(),
          8_000,
        )) as unknown as ParsedTransaction | null;
        if (!parsed) continue;
        transfers.push(analyseTransaction(parsed, wallet, reference));
      } catch {
        // A transaction that cannot be read is skipped rather than guessed at.
        continue;
      }
    }
    return transfers;
  }
}

export type ExceptionCode =
  | 'underpaid'
  | 'wrong_token'
  | 'wrong_recipient'
  | 'late'
  | 'duplicate'
  | 'failed'
  | 'unknown';

export interface VerifiedPayment {
  signature: string;
  paidAt: string;
  token: QuoteToken;
  tokenAmount: string;
  baseUnits: string;
  explorerUrl: string;
}

export interface PaymentException {
  code: ExceptionCode;
  detail: string;
  signature?: string;
}

export interface PaymentDecision {
  status: 'unpaid' | 'paid' | 'exception';
  payment: VerifiedPayment | null;
  exception: PaymentException | null;
}

export const explorerTxUrl = (signature: string) =>
  `https://explorer.solana.com/tx/${encodeURIComponent(signature)}?cluster=devnet`;

/**
 * Decide a bill's payment state from what the chain shows.
 *
 * Order matters: a failed, duplicated, misdirected or wrong-token transfer is an
 * exception even when an amount also looks right. Only a single successful
 * transfer that covers the signed quote can be Paid.
 */
export function decidePayment({
  transfers,
  quote,
  wallet,
  dueDate,
  now = new Date(),
}: {
  transfers: ChainTransfer[];
  quote: {
    token: QuoteToken;
    baseUnits: bigint;
    amount: string;
  } | null;
  wallet: string;
  dueDate: string;
  now?: Date;
}): PaymentDecision {
  const successful = transfers.filter((transfer) => !transfer.failed);
  const failed = transfers.filter((transfer) => transfer.failed);

  if (successful.length === 0) {
    if (failed.length > 0) {
      return {
        status: 'exception',
        payment: null,
        exception: {
          code: 'failed',
          detail: 'A transaction carrying this bill’s reference failed on devnet.',
          signature: failed[0]?.signature,
        },
      };
    }
    return { status: 'unpaid', payment: null, exception: null };
  }

  // Without a signed quote there is nothing to check the amount against, so a
  // transfer can never become Paid.
  if (!quote) {
    return {
      status: 'exception',
      payment: null,
      exception: {
        code: 'unknown',
        detail:
          'A transfer arrived for this bill, but no signed quote was presented, so the amount could not be verified.',
        signature: successful[0]?.signature,
      },
    };
  }

  if (successful.length > 1) {
    return {
      status: 'exception',
      payment: null,
      exception: {
        code: 'duplicate',
        detail: `${successful.length} successful transfers carry this bill’s reference. Only one payment is expected; refund the extra manually.`,
        signature: successful[0]?.signature,
      },
    };
  }

  const transfer = successful[0] as ChainTransfer;
  const credited = creditFor(transfer, quote.token);
  const otherTokens = transfer.tokenCredits.filter(
    (credit) => credit.mint !== expectedMint(quote.token),
  );

  if (credited === 0n && otherTokens.length > 0) {
    const wrong = otherTokens[0] as { mint: string };
    return {
      status: 'exception',
      payment: null,
      exception: {
        code: 'wrong_token',
        detail: `The transfer credited mint ${wrong.mint} instead of ${
          quote.token === 'USDC' ? 'devnet USDC' : 'SOL'
        }.`,
        signature: transfer.signature,
      },
    };
  }

  if (credited === 0n) {
    return {
      status: 'exception',
      payment: null,
      exception: {
        code: 'wrong_recipient',
        detail: `The transaction did not credit the bill’s wallet (${wallet.slice(0, 4)}…${wallet.slice(-4)}).`,
        signature: transfer.signature,
      },
    };
  }

  if (credited < quote.baseUnits) {
    return {
      status: 'exception',
      payment: null,
      exception: {
        code: 'underpaid',
        detail: `Received ${baseUnitsToAmount(credited, quote.token)} ${quote.token}, under the quoted ${quote.amount} ${quote.token}.`,
        signature: transfer.signature,
      },
    };
  }

  const paidAt = transfer.blockTime
    ? new Date(transfer.blockTime * 1000)
    : null;

  if (paidAt && isAfterDueDate(paidAt, dueDate)) {
    return {
      status: 'exception',
      payment: null,
      exception: {
        code: 'late',
        detail: `The payment arrived after the ${dueDate} due date, so it is flagged for review instead of being marked Paid.`,
        signature: transfer.signature,
      },
    };
  }

  return {
    status: 'paid',
    payment: {
      signature: transfer.signature,
      paidAt: (paidAt ?? now).toISOString(),
      token: quote.token,
      tokenAmount: baseUnitsToAmount(credited, quote.token),
      baseUnits: credited.toString(),
      explorerUrl: explorerTxUrl(transfer.signature),
    },
    exception: null,
  };
}

function expectedMint(token: QuoteToken): string {
  // SOL has no mint; USDC is compared against Circle's devnet mint.
  return token === 'USDC' ? USDC_DEVNET_MINT : '';
}

function creditFor(transfer: ChainTransfer, token: QuoteToken): bigint {
  if (token === 'SOL') {
    return BigInt(Math.max(0, Math.round(transfer.solLamportsToRecipient)));
  }
  const credit = transfer.tokenCredits.find(
    (entry) => entry.mint === USDC_DEVNET_MINT,
  );
  return BigInt(Math.max(0, Math.round(credit?.baseUnits ?? 0)));
}

function isAfterDueDate(paidAt: Date, dueDate: string): boolean {
  const dueEnd = new Date(`${dueDate}T23:59:59.999Z`);
  return paidAt.getTime() > dueEnd.getTime();
}
