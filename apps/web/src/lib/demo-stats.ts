import type { StatsResponse } from "@qr-tracker/shared";

import { shiftDate } from "./dates.js";

/** Six weeks of made-up scans for the example dashboard (never sent anywhere). */
const DEMO_DAYS = 42;

const CITY_COUNTRY: Record<string, string> = {
  Daejeon: "KR",
  Seoul: "KR",
  Paris: "FR",
  Lyon: "FR",
  "New York": "US",
  Tokyo: "JP",
  Berlin: "DE",
};

/** A small seeded generator, so the example looks the same on every visit. */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return state / 4_294_967_296;
  };
}

/** Splits `total` into whole numbers proportional to `weights` (largest remainders). */
export function distribute(total: number, weights: readonly number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) return weights.map(() => 0);
  const exact = weights.map((w) => (total * w) / sum);
  const counts = exact.map(Math.floor);
  let left = total - counts.reduce((a, b) => a + b, 0);
  const byRemainder = exact
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder);
  for (const { index } of byRemainder) {
    if (left === 0) break;
    counts[index] = (counts[index] ?? 0) + 1;
    left -= 1;
  }
  return counts;
}

function top<T extends string | null>(
  total: number,
  shares: readonly (readonly [T, number])[],
): { value: T; count: number }[] {
  const counts = distribute(
    total,
    shares.map(([, share]) => share),
  );
  return shares
    .map(([value], index) => ({ value, count: counts[index] ?? 0 }))
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count);
}

/** The example dashboard's data, ending `today` (YYYY-MM-DD in `tz`). */
export function demoStats(today: string, tz: string): StatsResponse {
  const random = seededRandom(20_261_224);
  const from = shiftDate(today, -(DEMO_DAYS - 1));
  const dayOfWeek = [0, 0, 0, 0, 0, 0, 0];

  const byDay = Array.from({ length: DEMO_DAYS }, (_, i) => {
    const date = shiftDate(from, i);
    // 0 = Monday … 6 = Sunday, as in the API.
    const weekday = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
    // A launch peak, then a steady flow, quieter at weekends.
    const level = 14 + 26 * Math.exp(-i / 6);
    const scans = Math.round(level * (weekday >= 5 ? 0.45 : 1) * (0.75 + random() * 0.5));
    dayOfWeek[weekday] = (dayOfWeek[weekday] ?? 0) + scans;
    return { date, scans, uniqueVisitors: Math.round(scans * (0.78 + random() * 0.12)) };
  });

  const scans = byDay.reduce((sum, day) => sum + day.scans, 0);
  const uniqueVisitors = byDay.reduce((sum, day) => sum + day.uniqueVisitors, 0);
  const hourWeights = [
    0.2, 0.1, 0.05, 0.05, 0.05, 0.1, 0.4, 1.2, 2.6, 3.4, 3.1, 3.6, 5.2, 4.8, 3.5, 3.2, 3.6, 4.4,
    4.1, 3, 2.2, 1.6, 0.9, 0.4,
  ];

  return {
    range: { from, to: today, tz, includeBots: false },
    totals: {
      scans,
      uniqueVisitors,
      firstScanAt: `${from}T00:41:00.000Z`,
      lastScanAt: new Date(Date.now() - 47 * 60_000).toISOString(),
    },
    byDay,
    byHour: null,
    hourOfDay: distribute(scans, hourWeights),
    dayOfWeek,
    topCountries: top(scans, [
      ["KR", 46],
      ["FR", 19],
      ["US", 10],
      ["JP", 7],
      ["DE", 5],
      ["GB", 4],
      ["SG", 3],
      ["CA", 3],
      [null, 3],
    ]),
    topCities: top(scans, [
      ["Daejeon", 27],
      ["Seoul", 15],
      ["Paris", 11],
      ["Lyon", 5],
      ["New York", 5],
      ["Tokyo", 5],
      ["Berlin", 4],
      [null, 28],
    ]).map(({ value, count }) => ({
      value,
      count,
      country: value === null ? null : (CITY_COUNTRY[value] ?? null),
    })),
    topDevices: top(scans, [
      ["mobile", 86],
      ["desktop", 10],
      ["tablet", 4],
    ]),
    topOs: top(scans, [
      ["iOS", 51],
      ["Android", 37],
      ["Windows", 6],
      ["Mac OS", 4],
      [null, 2],
    ]),
    topBrowsers: top(scans, [
      ["Mobile Safari", 47],
      ["Chrome", 31],
      ["Samsung Browser", 11],
      ["Safari", 5],
      ["Edge", 4],
      [null, 2],
    ]),
    topLanguages: top(scans, [
      ["ko", 44],
      ["fr", 20],
      ["en", 25],
      ["ja", 6],
      ["de", 5],
    ]),
    topIsps: [],
  };
}
