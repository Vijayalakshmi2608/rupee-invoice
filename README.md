# Rupee Invoice

**Bill in rupees. Get paid on Solana.**

A rupee-first invoice for student freelancers in India. The freelancer writes a
bill in ₹ and shares one link; the client pays in SOL or devnet test USDC; the
server verifies the transaction on-chain before a bill can ever read as **Paid**.

Built for the **CoinGecko × Superteam Long Tail** hackathon, Consumer Apps track.
Everything runs on **Solana devnet** — test money only, no real payments.

---

## Status

| Area | Today |
| --- | --- |
| Landing, Dashboard, New bill, Settings | Working |
| Bill storage | **IndexedDB** on the device, validated on read, one-time import of earlier localStorage bills |
| Demo data | Five labelled sample bills, never written into real bills |
| Wallet validation | Real 32-byte base58 check; rejects seed phrases and private keys |
| CoinGecko proxy | `GET /api/quote` — allowlisted, 60-second cache, typed errors |
| Live quote | Pay page, SOL / test USDC, 2-minute countdown, peg guard, signed quote bound to one bill |
| Signed bill links | `POST /api/bills` signs the bill; `/pay/<token>` refuses a bad signature |
| Wallet + QR | Wallet Standard connect, devnet transfer from the wallet, Solana Pay QR |
| On-chain verification | `GET /api/payments` reads devnet for the bill’s reference; the browser never sets status |
| Token Check | `GET /api/token-check` — CoinGecko price and top-pool liquidity for a mainnet mint, judged by the server against the $50,000 floor |
| Receipts | `/receipt/<id>` and **Print receipt** render only a server-verified `chain` payment |
| Value Since Paid | `GET /api/price-history` — the received tokens valued in ₹ at payment time and now, with a 7-day sparkline, on the receipt, in print, and on a paid dashboard row |
| Volatility Shield | 24h and 7d SOL movement in ₹ on New bill; a 24h move past 5% suggests test USDC; an optional 0–3% price buffer is HMAC-signed into the bill and applied to the quote |
| Language | English and Tamil across every screen, remembered per device and reflected in `<html lang>` |
| Backup | Settings exports every real bill as JSON and restores a validated file; demo bills are never included |

## Stack

- **React 19.3**, **TypeScript 5.9**, **Vite 8**, **Tailwind CSS 4.3** (v4 uses
  the `@tailwindcss/vite` plugin and a CSS `@theme` block).
- **Vercel**: static SPA output in `dist/`, API routes in `api/` on the Node
  runtime, SPA fallback in `vercel.json`.
- **Solana**: `@solana/kit` 8.6 with `@solana/pay` 1.2, Wallet Standard via
  `@solana/kit-plugin-wallet`.
- **CoinGecko Pro API** (`pro-api.coingecko.com/api/v3`, header
  `x-cg-pro-api-key`) for INR rates, INR price history, the USDC peg check and
  Solana onchain token/pool data for the Token Check.

No database. No accounts.

## How Solana is used

- The receiving wallet is a public Solana address validated in the browser;
  the app never requests a seed phrase or private key.
- Wallet Standard connects a user's wallet for a devnet transfer, while the
  Solana Pay QR contains the recipient, token amount and a unique reference.
- The server reads devnet transactions for that reference and verifies the
  recipient, token mint, amount, timing, duplicate count and transaction
  status. Only a successful server-side verification can mark a bill paid.
- Signed bill links and signed quotes bind the rupee amount, token choice and
  reference together, so the browser cannot change what the server verifies.

## Layout

```
api/          Vercel entry points (one per route + a JSON-404 catch-all)
server/api/   the handlers: Request in, Response out (framework-free)
server/_lib/  CoinGecko client, chain reader, signing, Node adapter
shared/       shapes and maths shared by browser, server and tests
src/          the React app
tests/        unit + endpoint tests, plus gated live tests
```

Each handler is a plain `(Request, env) => Response` function. `api/*.ts` wraps
it for Vercel, `vite.config.ts` mounts the same function in-process during
development, and the tests call it directly — one implementation, three hosts.

## Quick start

```bash
npm install
cp .env.example .env.local     # then fill in the two values below
npm run dev                    # http://localhost:3000 (UI + /api in one process)

npm run check                  # typecheck (app + server) + tests + secret scan
npm run build                  # typecheck + production build into dist/
node scripts/smoke-local.mjs   # live end-to-end check against npm run dev
```

`npm run dev` serves both the app and the real API handlers, reading
`.env.local`. No second process; the Vercel-compatible handlers run in the same dev server.

> **Judge quick test**: open the live link below and choose **Judge demo** to
> inspect the complete UI without a wallet. For the real payment path, create
> a bill with a devnet wallet, open its signed link, and pay with devnet SOL or
> test USDC; then use **Check devnet for payment** to see the server-verified
> result.
>
> - Live link: `[add deployed Vercel URL]`
> - Demo video: `[add demo video URL]`
> - Screenshots: `[add screenshots or folder link]`

Turn on the pre-commit key scan once per clone:

```bash
git config core.hooksPath .githooks
```

## Deploying to Vercel

1. Import the repository in Vercel. The defaults from `vercel.json` apply:
   build `npm run build`, output `dist/`.
2. **Settings → Environment Variables** — add, for Production and Preview:
   - `COINGECKO_API_KEY` — the CoinGecko Analyst key.
   - `BILL_SIGNING_SECRET` — 32 random bytes, hex:
     `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   - `SOLANA_RPC_URL` — optional; a devnet RPC that accepts your region’s egress.
3. Deploy. `api/` becomes serverless functions; `dist/` is served with an SPA
   fallback, so `/pay/<token>` and `/receipt/<id>` load directly.

Secrets are read only from the environment (`process.env`) inside `api/` and
`server/`. They are never `VITE_`-prefixed, never in `dist/`, never logged.

## The two money features

### Value Since Paid

`GET /api/price-history?asset=SOL|USDC&days=7` returns CoinGecko’s INR series
(cached 60 seconds, shared by every screen in the browser too). For a verified
payment the app shows:

- **At payment** — the bill’s rupee value, including any signed buffer.
- **Now** — what the received tokens are worth at the latest ₹ price.
- **Change** — the difference and percentage, with a 7-day sparkline.

It is labelled **Information only, not advice** everywhere it appears, is on the
printed receipt, and says **Cannot verify** when history is missing rather than
showing a made-up number.

### Volatility Shield

New bill shows SOL’s 24-hour and 7-day move in ₹. A 24-hour move beyond **5%**
suggests billing in test USDC. The optional **price buffer** (0–3%, default 0)
is signed into the bill (`bufferBps`) and applied by the server when it quotes,
so it appears as its own line on the pay page and the receipt:

```
Bill amount            ₹18,500
Price buffer (1.5%)       ₹277.50
Quoted total           ₹18,777.50
```

The buffer cannot be edited in the link: changing it invalidates the HMAC, and a
quote signed with a different buffer is rejected with `quote_mismatch`.

## API

| Route | Purpose |
| --- | --- |
| `GET /api/quote?bill=<token>&token=SOL\|USDC` | Quote from the **signed bill** (amount + buffer). `paise`+`ref` is the sample-bill form |
| `POST /api/bills` | Validate, sign and return a bill plus its link token |
| `GET /api/bill?token=…` | Return the bill once the HMAC verifies |
| `GET /api/payments?token=…&quote=…` | The only source of `paid` / `unpaid` / `overdue` / `exception` |
| `GET /api/token-check?mint=…` | Read-only price and top-pool liquidity for a mainnet mint |
| `GET /api/price-history?asset=SOL\|USDC&days=7` | INR price history for Value Since Paid and the shield |

Unknown `/api/*` paths answer a JSON 404 — never the app shell.

### How a payment is decided

`decidePayment` (in `server/_lib/chain.ts`) is pure and tested case by case.
Only a single successful transfer that credits the bill wallet with at least the
**signed** quote amount, on time, becomes `paid`. Everything else is an
exception: `underpaid`, `wrong_token`, `wrong_recipient`, `late`, `duplicate`,
`failed`, `unknown` (a transfer with no signed quote). A missing or tampered
quote can only make the result stricter.

## How the CoinGecko API is used

All calls go through `server/_lib/coingecko.ts`; there is no other client.

- **Allowlist.** One upstream host and an explicit path table:
  `/simple/price`, `/coins/:id/market_chart` (only `solana` and `usd-coin`) and
  `/onchain/networks/:network/tokens/:address`. Unknown paths throw before a
  request is made, unknown query params are dropped, and the key only ever
  travels in a header.
- **Cache.** 60 seconds, per server process; responses report `meta.cached`.
- **Quote maths** lives in `shared/quote.ts` and runs on the server only: the
  browser sends a signed bill token and a token choice, never a rate or an
  amount. Token amounts round **up** at 6 decimals.
- **Errors.** `missing_key`, `invalid_key`, `rate_limited` (with
  `retryAfterSeconds`), `upstream_error`, `upstream_timeout`,
  `invalid_request`, `not_found`. The key is never echoed.
- **Attribution.** CoinGecko-powered screens use the official wording **“Data
  provided by Coingecko”**, linked to <https://www.coingecko.com/en/api>. It is
  shown close to the displayed quote, Token Check result, Value Since Paid
  figures, and volatility data. The same attribution appears in the site
  footer, on receipts, in the print receipt layout, and in any shared receipt
  preview that displays CoinGecko-derived data.

## Testing

```bash
npm run check            # typecheck + tests + secret scan
npm test                 # just the tests (live tests are gated by credentials)
npm run typecheck        # tsc --noEmit, then tsc -p tsconfig.server.json
```

Covered: HMAC signing and tampering, quote maths, buffer maths, buffer and
signature tamper rejection, history parsing, value-change maths, volatility
thresholds, missing-data paths, the payment decision order, the backup format,
the wallet validator and English/Tamil dictionary parity.

Live tests run only when credentials are present:

```bash
COINGECKO_API_KEY=… npx vitest run tests/functions/coingecko.test.ts
SOLANA_LIVE=1 npx vitest run tests/live
```

The local smoke script exercises the real endpoints end to end (create a bill,
open it, quote it live, check devnet, tamper with link/quote, read history):

```bash
npm run dev
node scripts/smoke-local.mjs
```

## Data and safety

- Bills live in IndexedDB. Clearing site data deletes them — Settings exports
  and restores a JSON backup for exactly this reason.
- The browser never decides payment status and never computes a rate.
- No seed phrase or private key is ever requested; pasted ones are rejected.
- Every payment screen carries **Test network, no real money**, and the app is
  **not financial advice**.
- Token mints in `shared/tokens.ts` are covered by tests against Circle’s
  official USDC address list.

## References

- CoinGecko authentication — <https://docs.coingecko.com/reference/authentication>
- CoinGecko market chart — <https://docs.coingecko.com/reference/coins-id-market-chart>
- CoinGecko token data by address — <https://docs.coingecko.com/reference/token-data-contract-address>
- CoinGecko top pools — <https://docs.coingecko.com/reference/top-pools-contract-address>
- Vercel functions — <https://vercel.com/docs/functions>
- Circle USDC contract addresses — <https://developers.circle.com/stablecoins/usdc-contract-addresses>
- Solana Pay SDK — <https://docs.solanapay.com>

---

Built during the CoinGecko × Superteam Long Tail hackathon (1–31 December 2026).
