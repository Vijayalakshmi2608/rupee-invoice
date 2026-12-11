import { readBillPayload } from '../../shared/bill.js';
import type { BillPayload } from '../../shared/bill.js';
import { readQuotePayload } from '../../shared/quote.js';
import type { QuotePayload } from '../../shared/quote.js';
import { signToken, verifyToken } from '../../shared/hmac.js';

export class SigningNotConfiguredError extends Error {
  constructor() {
    super(
      'Signed bill links need BILL_SIGNING_SECRET. Add it to the deployment’s environment variables and redeploy.',
    );
    this.name = 'SigningNotConfiguredError';
  }
}

export function signingSecret(env: { BILL_SIGNING_SECRET?: string }): string {
  const secret = env.BILL_SIGNING_SECRET?.trim();
  // A short secret is treated as unset: it cannot be a safe HMAC key.
  if (!secret || secret.length < 16) throw new SigningNotConfiguredError();
  return secret;
}

export async function signBill(
  secret: string,
  bill: BillPayload,
): Promise<string> {
  return signToken(secret, bill);
}

export async function verifyBill(
  secret: string,
  token: string,
): Promise<BillPayload | null> {
  const payload = await verifyToken(secret, token);
  if (!payload) return null;
  return readBillPayload(payload);
}

export async function signQuote(
  secret: string,
  quote: QuotePayload,
): Promise<string> {
  return signToken(secret, quote);
}

export async function verifyQuote(
  secret: string,
  token: string,
): Promise<QuotePayload | null> {
  const payload = await verifyToken(secret, token);
  if (!payload) return null;
  return readQuotePayload(payload);
}
