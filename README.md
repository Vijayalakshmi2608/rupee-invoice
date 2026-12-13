<div align="center">

# 🧾 Rupee Invoice

### Bill in rupees. Get paid on Solana. Know it's real.

**The invoice tool for India's student freelancers, priced live with CoinGecko data and verified on-chain, not on trust.**

[![Live demo](https://img.shields.io/badge/▶_Live_demo-rupee--invoice.vercel.app-0F6B4F?style=for-the-badge)](https://rupee-invoice.vercel.app)
[![Demo video](https://img.shields.io/badge/🎬_3--min_demo-watch-E8A317?style=for-the-badge&labelColor=14231D)](VIDEO_LINK_HERE)

![Solana](https://img.shields.io/badge/Solana-devnet-9945FF?style=flat-square&logo=solana&logoColor=white)
[![Data provided by Coingecko](https://img.shields.io/badge/Data_provided_by-Coingecko-8DC63F?style=flat-square)](https://www.coingecko.com/)
![Track](https://img.shields.io/badge/Long_Tail-Consumer_Apps-0F6B4F?style=flat-square)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?style=flat-square&logo=vercel&logoColor=white)
![Tests](https://img.shields.io/badge/tests-190_passing-3DDC97?style=flat-square)
![Languages](https://img.shields.io/badge/English_%2B_தமிழ்-every_screen-E8A317?style=flat-square)
![No database](https://img.shields.io/badge/no_database-no_accounts-14231D?style=flat-square)
![Secrets](https://img.shields.io/badge/secrets-server_only-B3261E?style=flat-square)

<img src="docs/screenshots/dashboard-paid.png" alt="Rupee Invoice dashboard showing a ₹2,000 bill verified as Paid on Solana devnet, with Value Since Paid" width="820" />

<sub>A real devnet payment, verified by the server. The Value Since Paid card shows ₹2,000 at payment against ₹1,986.23 now.</sub>

</div>

---

## 💥 The problem nobody talks about

A student in Chennai finishes a ₹18,500 project for a client abroad. Bank transfers are slow and costly. Crypto is fast, but it raises three questions that stop a first-timer cold:

1. **"How much is that in SOL?"** The price moves every minute.
2. **"Did they really pay me, and the right amount?"** Screenshots can be faked.
3. **"What if the price drops before I cash out?"**

Existing tools solve none of this in rupees, in your own language, without an account.

## ✨ The idea

**Rupee Invoice** turns a rupee bill into a payment link that is priced live, protected against tampering, and marked **Paid only after the blockchain proves it.**

> The freelancer writes the bill in **₹**. The client pays in **SOL or test USDC**. The server reads Solana and decides. Nobody has to trust anybody.

It is the "pay with any token, price in your own currency" idea from the track brief, built for a user nobody serves yet: a student freelancer in India, working in English or Tamil.

---

## 🔄 How it works

```
Freelancer                 Server                  Client
    |                        |                       |
    | 1. Bill in ₹           |                       |
    |----------------------->|                       |
    |                        |                       |
    | 2. Signs the bill      |                       |
    |    (HMAC)              |                       |
    |<-----------------------|                       |
    |    Signed pay link     |                       |
    |                        |                       |
    | 3. Shares link on WhatsApp (English or தமிழ்)  |
    |----------------------------------------------->|
    |                        |                       |
    |                        |<----------------------|
    |                        | 4. Opens link         |
    |                        |                       |
    |                        | 5. Live CoinGecko     |
    |                        |    quote              |
    |                        |    2-min countdown    |
    |                        |    signed             |
    |                        |---------------------->|
    |                        |                       |
    |                        |<----------------------|
    |                        | 6. Pays: wallet or QR |
    |                        |                       |
    |                        | 7. Reads Solana for   |
    |                        |    bill's unique      |
    |                        |    reference          |
    |                        |                       |
    |<-----------------------|---------------------->|
    |   ✓ Payment verified   | Receipt + Explorer    |
    |                        | link                  |
```

**The browser never sets a status and never chooses a rate.** Only the server can say Paid.

---

## 📸 Screenshots

| Write a bill in rupees | Verified and tracked |
| --- | --- |
| ![New bill: client, line items, wallet check, live preview](docs/screenshots/new-bill.png) | ![Dashboard: ₹2,000 bill marked Paid with Value Since Paid](docs/screenshots/dashboard-paid.png) |
| **A live preview as you type, a Solana wallet check, and a signed link when you save.** | **Totals by status. Paid comes from the devnet chain, never from the browser.** |

| தமிழ் on every screen | Your data stays with you |
| --- | --- |
| ![Dashboard in Tamil](docs/screenshots/dashboard-tamil.png) | ![Settings: language, backup and restore](docs/screenshots/settings-backup.png) |
| **The whole app switches between English and Tamil, remembered per device.** | **No account. Export and restore your bills as a checked JSON file.** |

---

## 🧰 Features

### 🧾 Billing
| | |
| --- | --- |
| **New bill** | Client, note, due date (default +14 days), line items with quantity and rate, total computed live in paise |
| **Live bill preview** | The bill paper renders as you type |
| **Wallet address check** | Real base58, 32-byte validation. Seed phrases, private keys and wrong lengths are each rejected with their own message |
| **Signed bill links** | HMAC-signed. The client cannot change the amount or due date, and a changed link is refused |
| **Dashboard** | Totals by status, search by client, number or note, copy link, empty and no-match states, a banner if storage is blocked |
| **Demo mode** | Five labelled sample bills, never mixed with real data, never exported |
| **Backup** | Export all real bills as JSON. Restore only a checked file; bad, foreign, wrong-version or empty files are refused with separate messages |

### 💸 Payments
| | |
| --- | --- |
| **Live quote** | SOL or devnet test USDC, priced from CoinGecko on the server |
| **Quote safety** | 2-minute countdown, USDC peg guard, quote signed and bound to one bill |
| **Two ways to pay** | Wallet Standard connect and sign, or a Solana Pay QR for phone wallets |
| **On-chain verification** | `GET /api/payments` reads devnet for the bill's reference |
| **Exceptions, never silent** | `underpaid` · `wrong_token` · `wrong_recipient` · `late` · `duplicate` · `failed` · `unknown` |
| **Receipts** | Printable, only for a server-verified payment, with signature and explorer link |

### 📈 The two money features
| | |
| --- | --- |
| **Value Since Paid** | Value at payment vs. value now, change in ₹ and %, 7-day sparkline, on the receipt, in print and on paid dashboard rows. Shows "Cannot verify" if history is missing |
| **Volatility Shield** | 24h and 7d SOL movement in ₹ while you bill. A 24h move past 5% suggests test USDC. An optional **0–3% buffer** is signed into the bill, applied by the server, and shown as its own line. Editing it breaks the signature |

### 🔎 Token Check
Read-only price and top-pool liquidity for any mainnet mint, judged by the server against a **$50,000** liquidity floor.

---

## 🛡️ Built to be hard to fool

| Attack | What happens |
| --- | --- |
| Edit the amount in the link | Signature fails, link refused |
| Edit the price buffer | Signature fails |
| Reuse a quote on another bill | `quote_mismatch` |
| Pay too little | `underpaid` exception, never Paid |
| Pay the wrong token | `wrong_token` exception |
| Pay twice | `duplicate` exception |
| Pay after the due date | `late` exception, flagged for review |
| Send a seed phrase as the wallet | Rejected with its own message |
| Look for the API key in the browser | Not there. Secrets are server environment variables only |

No sign-up. No accounts. No database. No seed phrase or private key is ever requested.

---

## 🦎 How Coingecko API is used

CoinGecko data **drives** the product. Without it there is no quote, no volatility reading, no value tracking and no token check.

| Screen | CoinGecko data | Endpoint |
| --- | --- | --- |
| Pay page quote | INR price of SOL and USDC | `/simple/price` |
| USDC peg guard | USDC price vs. $1 | `/simple/price` |
| Value Since Paid, Volatility Shield | INR price history | `/coins/:id/market_chart` |
| Token Check | Token price and top-pool liquidity | `/onchain/networks/:network/tokens/:address` |

- One client, one explicit **allowlist**; unknown paths fail before any request.
- **60-second cache**, deduped in-flight requests, typed errors (rate-limited, invalid key, upstream).
- The key travels only in a **server-side header** and never reaches the browser.

**Attribution** follows [CoinGecko's attribution guide](https://brand.coingecko.com/resources/attribution-guide). "Data provided by [Coingecko](https://www.coingecko.com/)" appears next to the quote and the price history, and in the footer. This project is not endorsed by or partnered with Coingecko.

## ◎ How Solana is used

- **Wallet Standard** connect and sign (`@solana/kit`).
- **Solana Pay** QR with a **unique reference** per bill (`@solana/pay`).
- **Devnet transfers** in SOL and test USDC, with the bill's reference attached.
- **Server-side verification** that reads the transaction and checks recipient, mint, amount and success before anything reads Paid.
- Everything runs on **devnet**: test money only.

---

## 🧪 Judge quick test (3 minutes)

1. Open the **[live app](https://rupee-invoice.vercel.app)**.
2. Click **Judge demo**: five labelled sample bills, no wallet needed.
3. For a real flow: **New bill** → paste a devnet wallet address → copy the signed pay link.
4. Open the link, choose SOL, see the live quote and countdown. The page explains how to get free test SOL.
5. Pay with a devnet wallet (free test SOL: [faucet.solana.com](https://faucet.solana.com/)) → watch **Payment verified** appear → open the receipt.
6. Try editing one character of the link, and see it refused.

**Tested end to end:** a ₹2,000 test bill was paid on Solana devnet and verified by the server (see the dashboard screenshot above).

---

## 🚀 Run it yourself

```bash
npm ci
cp .env.example .env.local     # fill in the values
npm run dev                    # app + API on one server
npm run check                  # typecheck + tests + secret scan
```

Environment variables (names only, set them in `.env.local` or Vercel):

| Name | Purpose |
| --- | --- |
| `COINGECKO_API_KEY` | CoinGecko Pro (Analyst) key, server only |
| `BILL_SIGNING_SECRET` | 32 random bytes, hex, signs bills and quotes |
| `SOLANA_RPC_URL` | Optional devnet RPC |

Generate the signing secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

**Deploy on Vercel:** import the repo, add the variables, deploy. Static app in `dist/`, API routes in `api/`. Redeploy after changing a variable.

## ✅ Quality

- **190 unit and endpoint tests**, a gated live test set, and a live smoke script
- English and Tamil dictionaries tested for parity
- Layouts checked at 360px and 1280px, with keyboard focus and contrast fixed
- Route-level code splitting, request aborts, unused dependencies removed
- Pre-commit **secret scan**

## 🏗️ What was built from 1 December

Everything in this repository was built during the CoinGecko × Superteam Long Tail hackathon (1–31 December 2026): the signed bill and quote system, the on-chain payment decision engine, Value Since Paid, Volatility Shield, Token Check, the bilingual interface and the test suite.

## ⚠️ Honest limits

- Devnet only: no real payments.
- Bills live in this browser's IndexedDB; clearing site data deletes them, so use Backup.
- Anyone with a pay link can see that bill.
- The free public devnet RPC can rate-limit; set `SOLANA_RPC_URL` if it does.
- Not financial advice.

---

<div align="center">

**Rupee Invoice** · bill in ₹ · priced live · verified on-chain · in English and தமிழ்

Data provided by [Coingecko](https://www.coingecko.com/)

</div>
