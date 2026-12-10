/**
 * Server-only configuration. On Vercel these arrive as project environment
 * variables; locally they come from an ignored `.env.local`.
 *
 * Nothing here is ever exposed to the browser bundle, and no value is logged.
 */
export interface ServerEnv {
  COINGECKO_API_KEY?: string;
  BILL_SIGNING_SECRET?: string;
  SOLANA_RPC_URL?: string;
}
