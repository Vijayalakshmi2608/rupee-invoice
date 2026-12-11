import { base64UrlDecode, base64UrlEncode, base64UrlDecodeText } from './codec.js';

/**
 * HMAC-SHA256 signing with Web Crypto: identical code in the Pages Function,
 * the browser and Node tests. A token is `base64url(payload).base64url(sig)`.
 */

async function importKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
}

export async function hmacSign(secret: string, message: string): Promise<string> {
  const key = await importKey(secret);
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(message),
  );
  return base64UrlEncode(new Uint8Array(signature));
}

/** Constant-time comparison: a wrong signature must not leak how wrong it is. */
function timingSafeEqual(a: string, b: string): boolean {
  const left = base64UrlDecode(a);
  const right = base64UrlDecode(b);
  if (!left || !right) return false;
  let diff = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i += 1) {
    diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  }
  return diff === 0;
}

export async function hmacVerify(
  secret: string,
  message: string,
  signature: string,
): Promise<boolean> {
  const expected = await hmacSign(secret, message);
  return timingSafeEqual(expected, signature);
}

export async function signToken(
  secret: string,
  payload: unknown,
): Promise<string> {
  const encoded = base64UrlEncode(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = await hmacSign(secret, encoded);
  return `${encoded}.${signature}`;
}

/**
 * Returns the parsed payload only when the signature is valid and the payload
 * is a JSON object. Every other outcome is null.
 */
export async function verifyToken(
  secret: string,
  token: string,
): Promise<Record<string, unknown> | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts as [string, string];
  if (!encoded || !signature) return null;
  if (!(await hmacVerify(secret, encoded, signature))) return null;
  const json = base64UrlDecodeText(encoded);
  if (!json) return null;
  try {
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}
