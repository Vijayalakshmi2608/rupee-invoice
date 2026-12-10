/**
 * CoinGecko price history maths: parsing, value since payment, and the
 * volatility reading. Pure functions only, so the browser and the server agree
 * on every number and every case is unit tested.
 */

export type HistoryAsset = 'SOL' | 'USDC';

/** How much history the app asks for and draws. */
export const HISTORY_DAYS = 7;

/** A 24-hour move larger than this suggests billing in a stablecoin. */
export const VOLATILITY_THRESHOLD = 0.05;

/** CoinGecko returns hourly points for a week; a cap keeps a response small. */
const MAX_POINTS = 400;

export interface PricePoint {
  /** Milliseconds since the epoch, as CoinGecko reports it. */
  t: number;
  /** Price of one token in rupees. */
  inr: number;
}

export interface PriceHistory {
  asset: HistoryAsset;
  currency: 'INR';
  points: PricePoint[];
  fetchedAt: string;
  source: 'coingecko';
}

/**
 * Read CoinGecko's `market_chart` body. A missing, empty or malformed series is
 * null — never an empty line drawn as if the price were zero.
 */
export function parseMarketChart(body: unknown): PricePoint[] | null {
  const record = body as { prices?: unknown } | null;
  const prices = record?.prices;
  if (!Array.isArray(prices)) return null;

  const points: PricePoint[] = [];
  for (const row of prices) {
    if (!Array.isArray(row) || row.length < 2) continue;
    const t = Number(row[0]);
    const inr = Number(row[1]);
    if (!Number.isFinite(t) || !Number.isFinite(inr) || t <= 0 || inr <= 0) continue;
    points.push({ t, inr });
  }
  if (points.length < 2) return null;

  // Older responses occasionally repeat a timestamp; keep the last value for
  // each one so the line never doubles back.
  const byTime = new Map<number, number>();
  for (const point of points) byTime.set(point.t, point.inr);
  const sorted = [...byTime.entries()]
    .sort(([a], [b]) => a - b)
    .map(([t, inr]) => ({ t, inr }));

  return sorted.length > MAX_POINTS ? sorted.slice(-MAX_POINTS) : sorted;
}

/**
 * Fractional change over the trailing window, or null when the window has no
 * usable pair of points. `0.05` means the price rose 5%.
 */
export function priceMovement(points: PricePoint[], hours: number): number | null {
  if (!Array.isArray(points) || points.length < 2) return null;
  const last = points[points.length - 1];
  if (!last || last.inr <= 0) return null;

  const cutoff = last.t - hours * 3_600_000;
  const window = points.filter((point) => point.t >= cutoff);
  const first = window[0];
  if (!first || first.t === last.t || first.inr <= 0) return null;

  return (last.inr - first.inr) / first.inr;
}

export interface VolatilityReading {
  change24h: number | null;
  change7d: number | null;
  /** True only when a real 24-hour move clears the threshold. */
  suggestUsdc: boolean;
  available: boolean;
}

/** The Volatility Shield reading shown while writing a bill. */
export function readVolatility(points: PricePoint[]): VolatilityReading {
  const change24h = priceMovement(points, 24);
  const change7d = priceMovement(points, HISTORY_DAYS * 24);
  return {
    change24h,
    change7d,
    available: change24h !== null,
    suggestUsdc: change24h !== null && Math.abs(change24h) > VOLATILITY_THRESHOLD,
  };
}

export interface ValueSincePaid {
  /** The bill's rupee value, which is what the payment was quoted against. */
  thenPaise: number;
  /** What the received tokens are worth in rupees at the latest price. */
  nowPaise: number;
  changePaise: number;
  /** Fraction: 0.05 is a 5% gain. */
  changePct: number;
}

/**
 * Value the tokens received against the bill's rupee amount. Anything missing —
 * no history, an unusable token amount, a zero bill — is null, which the UI
 * renders as “Cannot verify”.
 */
export function valueSincePaid({
  paidPaise,
  tokenAmount,
  points,
}: {
  paidPaise: number;
  tokenAmount: string;
  points: PricePoint[];
}): ValueSincePaid | null {
  if (!Number.isSafeInteger(paidPaise) || paidPaise <= 0) return null;
  const latest = points.length > 0 ? points[points.length - 1] : undefined;
  if (!latest || latest.inr <= 0) return null;

  const amount = Number(tokenAmount);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const nowPaise = Math.round(amount * latest.inr * 100);
  if (!Number.isSafeInteger(nowPaise)) return null;

  const changePaise = nowPaise - paidPaise;
  return {
    thenPaise: paidPaise,
    nowPaise,
    changePaise,
    changePct: changePaise / paidPaise,
  };
}

/**
 * Points for an inline SVG sparkline on a 0..width by 0..height box. Returns
 * null when there is nothing worth drawing.
 */
export function sparklinePoints(
  points: PricePoint[],
  width: number,
  height: number,
): string | null {
  if (points.length < 2 || width <= 0 || height <= 0) return null;

  const values = points.map((point) => point.inr);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || max || 1;

  return points
    .map((point, index) => {
      const x = (index / (points.length - 1)) * width;
      // A flat series draws through the middle instead of on the floor.
      const y = max === min ? height / 2 : height - ((point.inr - min) / span) * height;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(' ');
}
