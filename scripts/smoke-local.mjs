#!/usr/bin/env node
/**
 * Local end-to-end smoke test.
 *
 * Runs against a dev server that has `.env.local` set (CoinGecko key and a
 * BILL_SIGNING_SECRET), so it exercises the real endpoints, the real live rates
 * and a real signed quote:
 *
 *   npm run dev            # in one terminal
 *   node scripts/smoke-local.mjs
 *   node scripts/smoke-local.mjs http://127.0.0.1:3000
 *
 * It never moves money. Payment outcomes that need on-chain state (underpaid,
 * duplicate, wrong token) are covered by the unit tests on `decidePayment`.
 */
const BASE = process.argv[2] ?? 'http://127.0.0.1:3000';
const WALLET = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
}

async function json(path, init) {
  const response = await fetch(`${BASE}${path}`, init);
  const text = await response.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text.slice(0, 200);
  }
  return { status: response.status, body };
}

async function createBill(overrides = {}) {
  return json('/api/bills', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      number: 'RI-26-901',
      client: 'Smoke Client',
      note: 'Local smoke test',
      items: [{ description: 'Work', quantity: 1, unitPaise: 1_850_000 }],
      due: '2026-12-20',
      wallet: WALLET,
      bufferBps: 150,
      ...overrides,
    }),
  });
}

// 1. Create a signed bill with a price buffer.
const created = await createBill();
check(
  'create a signed bill (201)',
  created.status === 201 && typeof created.body?.token === 'string',
  `status ${created.status}`,
);
const token = created.body?.token ?? '';
check(
  'the buffer is signed into the bill',
  created.body?.bill?.bufferBps === 150,
  `bufferBps=${created.body?.bill?.bufferBps}`,
);

// 2. Open the signed link.
const opened = await json(`/api/bill?token=${encodeURIComponent(token)}`);
check(
  'open the signed link (200)',
  opened.status === 200 && opened.body?.bill?.client === 'Smoke Client',
  `status ${opened.status}`,
);

// 3. Live quote from the signed bill.
const quoted = await json(`/api/quote?token=USDC&bill=${encodeURIComponent(token)}`);
check(
  'quote from the signed bill (200, signing ok)',
  quoted.status === 200 && quoted.body?.meta?.signing === 'ok',
  `status ${quoted.status}, cached ${quoted.body?.meta?.cached}`,
);
check(
  'the quote applies the 1.5% buffer',
  quoted.body?.quote?.bufferPaise === 27_750 &&
    quoted.body?.quote?.payablePaise === 1_877_750,
  `payable ₹${(quoted.body?.quote?.payablePaise ?? 0) / 100}, ${quoted.body?.quote?.tokenAmount} USDC at ₹${quoted.body?.quote?.inrPerToken}`,
);
const quoteToken = quoted.body?.quoteToken ?? '';

// 4. Devnet check: nothing has been paid for this reference.
const payment = await json(
  `/api/payments?token=${encodeURIComponent(token)}&quote=${encodeURIComponent(quoteToken)}`,
);
check(
  'an unpaid bill is not Paid',
  payment.status === 200 && payment.body?.status === 'unpaid',
  `status ${payment.status} → ${payment.body?.status}`,
);

// 5. Overdue: a bill whose due date has passed is never Paid.
const overdueBill = await createBill({ number: 'RI-26-902', due: '2026-01-01' });
const overdueQuote = await json(
  `/api/quote?token=SOL&bill=${encodeURIComponent(overdueBill.body?.token ?? '')}`,
);
const overdue = await json(
  `/api/payments?token=${encodeURIComponent(overdueBill.body?.token ?? '')}&quote=${encodeURIComponent(overdueQuote.body?.quoteToken ?? '')}`,
);
check(
  'past the due date reads overdue, never Paid',
  overdue.body?.status === 'overdue',
  `status ${overdue.body?.status}`,
);
check(
  'the quote for it is signed and still valid',
  overdueQuote.status === 200 && typeof overdueQuote.body?.quoteToken === 'string',
  `quote expires ${overdueQuote.body?.quote?.expiresAt}`,
);

// 6. A tampered link is refused before anything renders.
const [payload, signature] = token.split('.');
const tampered = `${payload?.startsWith('e') ? 'f' : 'e'}${payload?.slice(1)}.${signature}`;
const badLink = await json(`/api/bill?token=${encodeURIComponent(tampered)}`);
check(
  'tampered link → 400 invalid_signature',
  badLink.status === 400 && badLink.body?.error?.code === 'invalid_signature',
  `status ${badLink.status} → ${badLink.body?.error?.code}`,
);

// 7. A tampered quote cannot lower the amount.
const tamperedQuote = `${quoteToken.startsWith('e') ? 'f' : 'e'}${quoteToken.slice(1)}`;
const badQuote = await json(
  `/api/payments?token=${encodeURIComponent(token)}&quote=${encodeURIComponent(tamperedQuote)}`,
);
check(
  'tampered quote → 400 invalid_quote',
  badQuote.status === 400 && badQuote.body?.error?.code === 'invalid_quote',
  `status ${badQuote.status} → ${badQuote.body?.error?.code}`,
);

// 8. A quote for another bill is refused.
const otherQuote = await json(
  `/api/quote?token=USDC&bill=${encodeURIComponent(overdueBill.body?.token ?? '')}`,
);
const mismatch = await json(
  `/api/payments?token=${encodeURIComponent(token)}&quote=${encodeURIComponent(otherQuote.body?.quoteToken ?? '')}`,
);
check(
  'quote for another bill → 400 quote_mismatch',
  mismatch.status === 400 && mismatch.body?.error?.code === 'quote_mismatch',
  `status ${mismatch.status} → ${mismatch.body?.error?.code}`,
);

// 9. Live INR history for both features.
const history = await json('/api/price-history?asset=SOL&days=7');
check(
  'live SOL price history (200, at least 2 points)',
  history.status === 200 && (history.body?.history?.points?.length ?? 0) >= 2,
  `status ${history.status}, ${history.body?.history?.points?.length} points, last ₹${history.body?.history?.points?.at(-1)?.inr}`,
);
const usdcHistory = await json('/api/price-history?asset=USDC');
check(
  'live USDC price history (200)',
  usdcHistory.status === 200 && (usdcHistory.body?.history?.points?.length ?? 0) >= 2,
  `status ${usdcHistory.status}`,
);
const badAsset = await json('/api/price-history?asset=DOGE');
check('unknown asset → 400', badAsset.status === 400, `status ${badAsset.status}`);

// 10. Token check still reads live data.
const tokenCheck = await json(
  '/api/token-check?mint=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
);
check(
  'live token check accepts USDC',
  tokenCheck.status === 200 && tokenCheck.body?.decision === 'accepted',
  `status ${tokenCheck.status} → ${tokenCheck.body?.decision}, top pool $${tokenCheck.body?.topPool?.reserveUsd}`,
);

// 11. Unknown API path is JSON, not the app shell.
const unknown = await json('/api/does-not-exist');
check(
  'unknown /api path → JSON 404',
  unknown.status === 404 && unknown.body?.error?.code === 'not_found',
  `status ${unknown.status}`,
);

// 12. Input guards.
const malformed = await json('/api/bills', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ number: 'bad' }),
});
check(
  'malformed bill → 400',
  malformed.status === 400,
  `status ${malformed.status} → ${malformed.body?.error?.code}`,
);

const failed = results.filter((entry) => !entry.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length > 0) process.exitCode = 1;
