const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

const INDEX = new Map<string, number>(
  ALPHABET.split('').map((char, index) => [char, index]),
);

/** Base58-encode bytes using the Bitcoin/Solana alphabet. */
export function base58Encode(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  const digits: number[] = [0];
  for (const byte of bytes) {
    let carry = byte;
    for (let i = 0; i < digits.length; i += 1) {
      carry += (digits[i] as number) << 8;
      digits[i] = carry % 58;
      carry = Math.floor(carry / 58);
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = Math.floor(carry / 58);
    }
  }

  let out = '';
  for (const byte of bytes) {
    if (byte !== 0) break;
    out += '1';
  }

  // The digit array is little-endian and may carry leading zero digits that
  // the zero-byte padding above already represents. A value of zero produces
  // no digits at all; it is fully expressed by the leading '1's.
  let end = digits.length - 1;
  while (end > 0 && digits[end] === 0) end -= 1;
  if (!(end === 0 && digits[0] === 0)) {
    for (let i = end; i >= 0; i -= 1) {
      out += ALPHABET[digits[i] as number];
    }
  }
  return out;
}

/** Decode base58 text, or return null when a character is outside the alphabet. */
export function base58Decode(text: string): Uint8Array | null {
  if (text.length === 0) return new Uint8Array(0);

  const bytes: number[] = [];
  for (const char of text) {
    const value = INDEX.get(char);
    if (value === undefined) return null;
    let carry = value;
    for (let i = 0; i < bytes.length; i += 1) {
      carry += (bytes[i] as number) * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }

  let leadingZeros = 0;
  for (const char of text) {
    if (char !== '1') break;
    leadingZeros += 1;
  }

  const out = new Uint8Array(leadingZeros + bytes.length);
  for (let i = 0; i < bytes.length; i += 1) {
    out[out.length - 1 - i] = bytes[i] as number;
  }
  return out;
}

const BASE58_ALPHABET = /^[1-9A-HJ-NP-Za-km-z]+$/;

export function looksBase58(text: string): boolean {
  return BASE58_ALPHABET.test(text);
}

/** 32 random bytes, base58-encoded: a Solana Pay reference. */
export function randomBase58(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return base58Encode(bytes);
}
