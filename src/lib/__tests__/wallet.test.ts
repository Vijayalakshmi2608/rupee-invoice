import { describe, expect, it } from 'vitest';
import { validateWalletAddress } from '../wallet';

const VALID_DEVNET_USDC = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';
const SYSTEM_PROGRAM = '11111111111111111111111111111111';

describe('wallet address validation', () => {
  it('accepts a real 32-byte base58 public address', () => {
    expect(validateWalletAddress(VALID_DEVNET_USDC)).toEqual({
      ok: true,
      address: VALID_DEVNET_USDC,
    });
    expect(validateWalletAddress(`  ${SYSTEM_PROGRAM}  `)).toEqual({
      ok: true,
      address: SYSTEM_PROGRAM,
    });
  });

  it('rejects a seed phrase instead of trying to use it', () => {
    const phrase =
      'legal winner thank year wave sausage worth useful legal winner thank yellow';
    expect(validateWalletAddress(phrase)).toEqual({ ok: false, reason: 'seed_phrase' });
    expect(
      validateWalletAddress('abandon ability able about above absent absorb abstract'),
    ).toEqual({ ok: false, reason: 'seed_phrase' });
  });

  it('rejects private keys in the formats people paste by mistake', () => {
    const jsonKeypair = `[${Array.from({ length: 64 }, () => 7).join(',')}]`;
    expect(validateWalletAddress(jsonKeypair)).toEqual({
      ok: false,
      reason: 'private_key',
    });

    const base64Secret = `${'A'.repeat(86)}==`;
    expect(validateWalletAddress(base64Secret)).toEqual({
      ok: false,
      reason: 'private_key',
    });
  });

  it('rejects base58 that is the wrong length', () => {
    expect(validateWalletAddress('abc')).toEqual({
      ok: false,
      reason: 'not_32_bytes',
    });
    expect(validateWalletAddress('1'.repeat(44))).toEqual({
      ok: false,
      reason: 'not_32_bytes',
    });
  });

  it('rejects characters that are not base58', () => {
    expect(validateWalletAddress('0OIlnotbase58')).toEqual({
      ok: false,
      reason: 'base58_charset',
    });
    expect(validateWalletAddress('has space inside')).toEqual({
      ok: false,
      reason: 'seed_phrase',
    });
  });

  it('rejects empty input', () => {
    expect(validateWalletAddress('   ')).toEqual({ ok: false, reason: 'empty' });
  });
});
