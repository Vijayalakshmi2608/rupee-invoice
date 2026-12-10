/**
 * Chain and token constants, shared by the browser and the Worker.
 *
 * USDC mainnet mint: Circle's official Solana USDC address.
 * USDC devnet mint: Circle's official test USDC on Solana devnet.
 * Both are asserted in tests so an accidental edit fails the build.
 */
export const USDC_MAINNET_MINT =
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
export const USDC_DEVNET_MINT = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';

export const USDC_DECIMALS = 6;
export const SOL_DECIMALS = 9;

/** Devnet only. A worker secret can point this at a private RPC. */
export const DEFAULT_DEVNET_RPC = 'https://api.devnet.solana.com';

export const SOLANA_CHAIN = 'solana:devnet';

export const solanaExplorerTx = (signature: string) =>
  `https://explorer.solana.com/tx/${encodeURIComponent(signature)}?cluster=devnet`;

export const solanaExplorerAddress = (address: string) =>
  `https://explorer.solana.com/address/${encodeURIComponent(address)}?cluster=devnet`;

/** Test USDC keeps its 6 decimals; SOL uses 9. */
export function toBaseUnits(amount: number, token: 'SOL' | 'USDC'): bigint {
  const decimals = token === 'SOL' ? SOL_DECIMALS : USDC_DECIMALS;
  if (!Number.isFinite(amount) || amount <= 0) return 0n;
  return BigInt(Math.round(amount * 10 ** decimals));
}
