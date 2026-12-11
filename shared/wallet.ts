import { base58Decode, looksBase58 } from './base58.js';

export type WalletCheck =
  | { ok: true; address: string }
  | {
      ok: false;
      reason:
        | 'empty'
        | 'seed_phrase'
        | 'private_key'
        | 'base58_charset'
        | 'not_32_bytes';
    };

/**
 * Validate a receiving wallet address without asking for (or ever accepting)
 * a secret. A Solana public key is exactly 32 base58-decoded bytes.
 *
 * This is deliberately strict about anything that could be a secret: seed
 * phrases, JSON keypair files and base64 private keys are rejected with a
 * message that tells the user to use the public address instead.
 */
export function validateWalletAddress(raw: string): WalletCheck {
  const value = raw.trim();
  if (value === '') return { ok: false, reason: 'empty' };

  // Keypair files first: their commas and brackets would otherwise read as a
  // phrase. solana-keygen writes a keypair as a JSON array of 64 byte values.
  if (value.startsWith('[') && value.endsWith(']')) {
    return { ok: false, reason: 'private_key' };
  }

  if (/^[A-Za-z0-9+/]{80,}={0,2}$/.test(value) && !looksBase58(value)) {
    return { ok: false, reason: 'private_key' };
  }

  if (/\s/.test(value) || value.includes(',')) {
    // A public key never contains whitespace. Multiple words is a phrase.
    return { ok: false, reason: 'seed_phrase' };
  }

  if (!looksBase58(value)) {
    return { ok: false, reason: 'base58_charset' };
  }

  const bytes = base58Decode(value);
  if (!bytes) return { ok: false, reason: 'base58_charset' };
  if (bytes.length === 64) return { ok: false, reason: 'private_key' };
  if (bytes.length !== 32) return { ok: false, reason: 'not_32_bytes' };

  return { ok: true, address: value };
}

export const walletErrorMessage: Record<
  Exclude<WalletCheck, { ok: true }>['reason'],
  string
> = {
  empty: 'Enter the devnet wallet address that should receive the money.',
  seed_phrase:
    'That looks like a seed phrase. Never paste one anywhere — this app only needs your public wallet address.',
  private_key:
    'That looks like a private key. Never share it. Paste only the public address, which is safe to share.',
  base58_charset:
    'A Solana address uses base58 characters only (no 0, O, I or l). Check the address and paste it again.',
  not_32_bytes:
    'A Solana address is 32 bytes of base58 data. This one is the wrong length — copy it from your wallet app.',
};
