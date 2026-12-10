import {
  address,
  appendTransactionMessageInstructions,
  createClient,
  createSolanaRpc,
  createTransactionMessage,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signAndSendTransactionMessageWithSigners,
} from '@solana/kit';
import type { TransactionSigner } from '@solana/kit';
import { walletSigner } from '@solana/kit-plugin-wallet';
import { createTransfer, encodeURL } from '@solana/pay';
import type { BillPayload } from '../../shared/bill';
import type { Quote } from '../../shared/quote';
import { base58Encode } from '../../shared/base58';
import {
  DEFAULT_DEVNET_RPC,
  SOLANA_CHAIN,
  USDC_DEVNET_MINT,
} from '../../shared/tokens';

/**
 * Browser-side Solana. Reads use the public devnet RPC (never a secret); the
 * wallet is discovered through Wallet Standard and signs its own transfer.
 */
export const rpc = createSolanaRpc(DEFAULT_DEVNET_RPC);

export const walletClient = createClient().use(
  walletSigner({ chain: SOLANA_CHAIN }),
);

export type AppWalletClient = typeof walletClient;

/** The exact Solana Pay transfer request the QR encodes. */
export function solanaPayUrl(
  bill: BillPayload,
  quote: Quote,
  label = 'Rupee Invoice',
): URL {
  return encodeURL({
    recipient: address(bill.wallet),
    amount: Number(quote.tokenAmount),
    ...(quote.token === 'USDC' ? { splToken: address(USDC_DEVNET_MINT) } : {}),
    reference: address(bill.ref),
    label,
    message: `Bill ${bill.number}`,
    memo: bill.number,
  });
}

/**
 * Build the same transfer the QR describes, for the connected wallet to sign:
 * recipient, quoted amount, devnet USDC mint, and the bill's reference so the
 * server can find it on-chain.
 */
export async function payBillWithWallet({
  bill,
  quote,
  signer,
}: {
  bill: BillPayload;
  quote: Quote;
  signer: TransactionSigner;
}): Promise<string> {
  const instructions = await createTransfer(rpc, signer, {
    recipient: address(bill.wallet),
    amount: Number(quote.tokenAmount),
    ...(quote.token === 'USDC' ? { splToken: address(USDC_DEVNET_MINT) } : {}),
    reference: address(bill.ref),
    memo: bill.number,
  });

  const { value: latestBlockhash } = await rpc.getLatestBlockhash().send();

  const withFeePayer = setTransactionMessageFeePayerSigner(
    signer,
    createTransactionMessage({ version: 0 }),
  );
  const withLifetime = setTransactionMessageLifetimeUsingBlockhash(
    latestBlockhash,
    withFeePayer,
  );
  const message = appendTransactionMessageInstructions(
    instructions,
    withLifetime,
  );

  const signatureBytes = await signAndSendTransactionMessageWithSigners(message);
  return base58Encode(signatureBytes);
}
