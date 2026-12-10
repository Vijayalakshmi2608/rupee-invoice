import { describe, expect, it } from 'vitest';
import { base58Decode, base58Encode, looksBase58, randomBase58 } from '../base58';

describe('base58', () => {
  it('round-trips arbitrary bytes', () => {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    const encoded = base58Encode(bytes);
    expect(base58Decode(encoded)).toEqual(bytes);
  });

  it('keeps leading zero bytes as leading ones', () => {
    const bytes = new Uint8Array(32);
    expect(base58Encode(bytes)).toBe('1'.repeat(32));
    expect(base58Decode('1'.repeat(32))).toEqual(bytes);
  });

  it('round-trips a single byte', () => {
    const bytes = new Uint8Array([1]);
    expect(base58Decode(base58Encode(bytes))).toEqual(bytes);
  });

  it('rejects characters outside the alphabet', () => {
    expect(base58Decode('0OIl')).toBeNull();
    expect(looksBase58('0OIl')).toBe(false);
  });

  it('makes 32-byte references', () => {
    const reference = randomBase58();
    expect(base58Decode(reference)?.length).toBe(32);
    expect(base58Decode(reference)).not.toEqual(base58Decode(randomBase58()));
  });
});
