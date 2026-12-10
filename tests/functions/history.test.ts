import { describe, expect, it } from 'vitest';
import {
  VOLATILITY_THRESHOLD,
  parseMarketChart,
  priceMovement,
  readVolatility,
  sparklinePoints,
  valueSincePaid,
} from '../../shared/history';
import type { PricePoint } from '../../shared/history';

const HOUR = 3_600_000;
const START = 1_765_000_000_000;

/** A clean hourly series with the given prices, one point per hour. */
function series(prices: number[]): PricePoint[] {
  return prices.map((inr, index) => ({ t: START + index * HOUR, inr }));
}

describe('parseMarketChart', () => {
  it('keeps valid pairs and sorts them by time', () => {
    const points = parseMarketChart({
      prices: [
        [START + 2 * HOUR, 12_600],
        [START, 12_500],
        [START + HOUR, 12_550],
      ],
    });
    expect(points).toEqual([
      { t: START, inr: 12_500 },
      { t: START + HOUR, inr: 12_550 },
      { t: START + 2 * HOUR, inr: 12_600 },
    ]);
  });

  it('drops malformed rows instead of turning them into zero prices', () => {
    const points = parseMarketChart({
      prices: [
        [START, 12_500],
        ['not-a-time', 9_999],
        [START + HOUR, null],
        [START + HOUR, 12_600],
        [START + 2 * HOUR, 0],
        [START + 3 * HOUR, -5],
        [START + 4 * HOUR, 12_700],
      ],
    });
    expect(points?.map((point) => point.inr)).toEqual([12_500, 12_600, 12_700]);
  });

  it('keeps the last value for a repeated timestamp', () => {
    const points = parseMarketChart({
      prices: [
        [START, 12_500],
        [START, 12_700],
        [START + HOUR, 12_800],
      ],
    });
    expect(points).toEqual([
      { t: START, inr: 12_700 },
      { t: START + HOUR, inr: 12_800 },
    ]);
  });

  it('returns null when there is no usable series', () => {
    expect(parseMarketChart(null)).toBeNull();
    expect(parseMarketChart({})).toBeNull();
    expect(parseMarketChart({ prices: 'nope' })).toBeNull();
    expect(parseMarketChart({ prices: [] })).toBeNull();
    expect(parseMarketChart({ prices: [[START, 12_500]] })).toBeNull();
  });
});

describe('priceMovement', () => {
  it('measures the trailing window, not the whole series', () => {
    const end = START + 30 * 24 * HOUR;
    const points = [
      { t: end - 7 * 24 * HOUR, inr: 8_000 },
      { t: end - 24 * HOUR, inr: 10_000 },
      { t: end, inr: 10_000 },
    ];
    // Flat over the last day, but 25% up over the week.
    expect(priceMovement(points, 24)).toBeCloseTo(0, 6);
    expect(priceMovement(points, 24 * 7)).toBeCloseTo(0.25, 6);
  });

  it('uses only the points inside the window', () => {
    const end = START + 30 * 24 * HOUR;
    const points = [
      { t: end - 7 * 24 * HOUR, inr: 5_000 },
      { t: end - 24 * HOUR, inr: 9_000 },
      { t: end, inr: 9_900 },
    ];
    expect(priceMovement(points, 24)).toBeCloseTo(0.1, 6);
    expect(priceMovement(points, 24 * 7)).toBeCloseTo(0.98, 6);
  });

  it('returns null when there is no pair to compare', () => {
    expect(priceMovement([], 24)).toBeNull();
    expect(priceMovement(series([12_000]), 24)).toBeNull();
    // With only two points, the whole series is the window.
    expect(
      priceMovement(
        [
          { t: START, inr: 12_000 },
          { t: START + 1_000, inr: 12_100 },
        ],
        24,
      ),
    ).toBeCloseTo(1 / 120, 9);
  });

  it('reports a fall as a negative fraction', () => {
    const points = [
      { t: START, inr: 12_000 },
      { t: START + 12 * HOUR, inr: 11_400 },
      { t: START + 24 * HOUR, inr: 11_400 },
    ];
    expect(priceMovement(points, 24)).toBeCloseTo(-0.05, 6);
  });
});

describe('readVolatility', () => {
  it('suggests USDC only when the 24h move clears 5%', () => {
    const flat = series([10_000, 10_000]);
    expect(readVolatility(flat).suggestUsdc).toBe(false);

    const calm = [
      { t: START, inr: 10_000 },
      { t: START + 24 * HOUR, inr: 10_400 },
    ];
    const calmReading = readVolatility(calm);
    expect(calmReading.available).toBe(true);
    expect(calmReading.change24h).toBeCloseTo(0.04, 6);
    expect(calmReading.suggestUsdc).toBe(false);

    const wild = [
      { t: START, inr: 10_000 },
      { t: START + 24 * HOUR, inr: 10_600 },
    ];
    const wildReading = readVolatility(wild);
    expect(wildReading.change24h).toBeCloseTo(0.06, 6);
    expect(wildReading.suggestUsdc).toBe(true);
  });

  it('treats a fall beyond the threshold as volatile too', () => {
    const crash = [
      { t: START, inr: 10_000 },
      { t: START + 24 * HOUR, inr: 9_000 },
    ];
    expect(readVolatility(crash).suggestUsdc).toBe(true);
    expect(VOLATILITY_THRESHOLD).toBe(0.05);
  });

  it('reports the 7-day move alongside the daily one', () => {
    const points = [
      { t: START, inr: 8_000 },
      { t: START + 3 * 24 * HOUR, inr: 9_000 },
      { t: START + 7 * 24 * HOUR, inr: 10_000 },
    ];
    const reading = readVolatility(points);
    expect(reading.change7d).toBeCloseTo(0.25, 6);
    expect(reading.suggestUsdc).toBe(false);
  });

  it('marks missing data as unavailable instead of calm', () => {
    const reading = readVolatility([]);
    expect(reading.available).toBe(false);
    expect(reading.change24h).toBeNull();
    expect(reading.suggestUsdc).toBe(false);
  });
});

describe('valueSincePaid', () => {
  const points = [
    { t: START, inr: 80 },
    { t: START + HOUR, inr: 86 },
  ];

  it('values the received tokens at the latest INR price', () => {
    const value = valueSincePaid({
      paidPaise: 1_850_000,
      tokenAmount: '215.12',
      points,
    });
    expect(value).not.toBeNull();
    expect(value?.thenPaise).toBe(1_850_000);
    // 215.12 USDC × ₹86 = ₹18,500.32
    expect(value?.nowPaise).toBe(1_850_032);
    expect(value?.changePaise).toBe(32);
    expect(value?.changePct).toBeCloseTo(32 / 1_850_000, 9);
  });

  it('reports a loss as a negative change', () => {
    const value = valueSincePaid({
      paidPaise: 1_000_000,
      tokenAmount: '100',
      points: [{ t: START, inr: 85 }],
    });
    expect(value?.nowPaise).toBe(850_000);
    expect(value?.changePaise).toBe(-150_000);
    expect(value?.changePct).toBeCloseTo(-0.15, 9);
  });

  it('cannot verify without history, a token amount or a bill amount', () => {
    expect(
      valueSincePaid({ paidPaise: 1_000_000, tokenAmount: '10', points: [] }),
    ).toBeNull();
    expect(
      valueSincePaid({
        paidPaise: 1_000_000,
        tokenAmount: 'not-a-number',
        points,
      }),
    ).toBeNull();
    expect(
      valueSincePaid({ paidPaise: 1_000_000, tokenAmount: '0', points }),
    ).toBeNull();
    expect(
      valueSincePaid({ paidPaise: 0, tokenAmount: '10', points }),
    ).toBeNull();
  });
});

describe('sparklinePoints', () => {
  it('maps the series across the full width and inside the height', () => {
    const points = series([100, 200, 150]);
    const path = sparklinePoints(points, 96, 26);
    expect(path).not.toBeNull();
    const pairs = (path as string).split(' ').map((pair) => pair.split(',').map(Number));
    expect(pairs[0]?.[0]).toBe(0);
    expect(pairs[2]?.[0]).toBe(96);
    for (const [, y] of pairs) {
      expect(y as number).toBeGreaterThanOrEqual(0);
      expect(y as number).toBeLessThanOrEqual(26);
    }
  });

  it('draws a flat series through the middle', () => {
    const path = sparklinePoints(series([100, 100, 100]), 96, 26);
    expect(path).toBe('0.00,13.00 48.00,13.00 96.00,13.00');
  });

  it('returns null when there is nothing to draw', () => {
    expect(sparklinePoints([], 96, 26)).toBeNull();
    expect(sparklinePoints(series([100]), 96, 26)).toBeNull();
  });
});
