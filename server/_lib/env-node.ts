import type { ServerEnv } from './env.js';

/**
 * Read the three secrets from the process environment.
 *
 * On Vercel these are project environment variables; locally they come from the
 * ignored `.env.local` that `vercel dev` / the dev plugin load. Only these three
 * names are read, so a stray variable cannot reach a handler.
 */
export function envFromProcess(): ServerEnv {
  return {
    COINGECKO_API_KEY: process.env.COINGECKO_API_KEY,
    BILL_SIGNING_SECRET: process.env.BILL_SIGNING_SECRET,
    SOLANA_RPC_URL: process.env.SOLANA_RPC_URL,
  };
}
