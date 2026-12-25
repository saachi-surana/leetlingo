// Every answer is computed a second way here, mostly by brute force.
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import EstimateScreen from '@/app/quant/estimate';
import { getDrills } from '@/db/drills';
import { resetDbForTests } from '@/db/schema';
import { contains, ESTIMATES, giveRange, newEstimateGame, parseAmount, points, QUESTIONS, rangeProblem, reviewEstimates } from '@/lib/estimateGame';
import { searchTitles } from '@/lib/search';

beforeEach(() => resetDbForTests());

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const big = (n: number, k: number) => Number(BigInt(n) ** BigInt(k));
const factorial = (n: number) => range(1, n).reduce((a, b) => a * BigInt(b), BigInt(1));
/** Pascal's triangle. */
const choose = (n: number, k: number) => {
  let row = [1];
  for (let i = 0; i < n; i++) row = [1, ...row.slice(1).map((x, j) => x + row[j]), 1];
  return row[k];
};
const primesBelow = (n: number) => range(2, n - 1).filter((p) => range(2, Math.floor(Math.sqrt(p))).every((d) => p % d !== 0)).length;
/** Average number of draws until all n kinds are seen, one new kind at a time. */
const collect = (n: number) => range(1, n).reduce((sum, left) => sum + n / left, 0);
const noShared = (people: number) => range(0, people - 1).reduce((p, i) => p * ((365 - i) / 365), 1);
const grow = (start: number, rate: number, times: number) => range(1, times).reduce((x) => x * (1 + rate), start);

const TRUTH: Record<string, () => number> = {
  'week-seconds': () => 7 * 24 * 60 * 60,
  'year-seconds': () => 365 * 24 * 60 * 60,
  'month-minutes': () => 30 * 24 * 60,
  'life-days': () => 80 * 365.25,
  'count-million': () => 1e6 / 60 / 60,
  'two-20': () => big(2, 20),
  'three-12': () => big(3, 12),
  'seventeen-4': () => big(17, 4),
  'letters-4': () => big(26, 4),
  'nine-factorial': () => Number(factorial(9)),
  'e-10': () => range(0, 60).reduce((s, k) => s + 10 ** k / Number(k === 0 ? 1 : factorial(k)), 0),
  'root-2m': () => 1000 * Math.SQRT2,
  'poker-hands': () => choose(52, 5),
  'twenty-choose-10': () => choose(20, 10),
  'grid-paths': () => {
    const ways = range(0, 8).map(() => range(0, 8).map(() => 1));
    for (const i of range(1, 8)) for (const j of range(1, 8)) ways[i][j] = ways[i - 1][j] + ways[i][j - 1];
    return ways[8][8];
  },
  'round-table': () => Number(factorial(8)) / 8,
  handshakes: () => range(1, 199).reduce((a, b) => a + b, 0),
  'different-digits': () => range(10_000, 99_999).filter((n) => new Set(String(n)).size === 5).length,
  'chess-squares': () => range(1, 8).reduce((s, size) => s + (9 - size) ** 2, 0),
  'sum-365': () => range(1, 365).reduce((a, b) => a + b, 0),
  'squares-100': () => range(1, 100).reduce((a, b) => a + b * b, 0),
  'primes-1000': () => primesBelow(1000),
  'primes-10000': () => primesBelow(10_000),
  'digits-2-1000': () => String(BigInt(2) ** BigInt(1000)).length,
  'digits-100-factorial': () => String(factorial(100)).length,
  'zeros-1000-factorial': () => /0*$/.exec(String(factorial(1000)))![0].length,
  'growth-7': () => grow(1000, 0.07, 30),
  'growth-daily': () => grow(100, 0.01, 365),
  'double-3': () => {
    let years = 0;
    for (let x = 1; x < 2; x *= 1.03 ** 0.001) years += 0.001;
    return years;
  },
  'all-faces': () => collect(6),
  'stickers-50': () => collect(50),
  // From k heads in a row: E(k) = 1 + E(k+1)/2 + E(0)/2, solved from the end.
  'five-heads': () => {
    let [a, b] = [0, 0]; // E = a + b * E(0)
    for (let k = 0; k < 5; k++) [a, b] = [1 + a / 2, b / 2 + 0.5];
    return a / (1 - b);
  },
  'first-ace': () => range(1, 49).reduce((s, first) => s + (first * choose(52 - first, 3)) / choose(52, 4), 0),
  'birthday-30': () => 100 * (1 - noShared(30)),
  'birthday-99': () => range(2, 365).find((n) => 1 - noShared(n) >= 0.99)!,
  'distinct-birthdays': () => range(1, 365).reduce((seen) => seen + (365 - seen) / 365, 0),
  'six-in-10': () => 100 * range(1, 10).reduce((s, k) => s + choose(10, k) * (1 / 6) ** k * (5 / 6) ** (10 - k), 0),
  'fifty-heads': () => range(1, 50).reduce((p, i) => (p * (50 + i)) / i / 4, 100),
  'light-minute': () => 299_792 * 60,
  'cube-litres': () => 15 ** 3,
};

it('every answer is right', () => {
  expect(ESTIMATES.map((e) => e.id).sort()).toEqual(Object.keys(TRUTH).sort());
  for (const e of ESTIMATES) expect([e.id, Math.abs(TRUTH[e.id]() / e.value - 1) < 1e-4]).toEqual([e.id, true]);
});

it('reads amounts the way people type them', () => {
  for (const [text, n] of [['30k', 3e4], ['1.5m', 1.5e6], ['30 million', 3e7], ['2,500', 2500], ['70%', 70], ['1.2 bn', 1.2e9], ['5 thousand', 5000], ['14.7', 14.7]] as const) expect(parseAmount(text)).toBeCloseTo(n, 6);
  for (const text of ['', 'k', 'many', '1.2.3']) expect(parseAmount(text)).toBeNull();
  expect(rangeProblem(null, 3)).toMatch(/two numbers/);
  expect(rangeProblem(0, 3)).toMatch(/above 0/);
  expect(rangeProblem(4, 3)).toMatch(/not be below/);
  expect(rangeProblem(3, 3)).toBeNull();
});

it('pays best for the range you are 80% sure of', () => {
  const e = { ...ESTIMATES[0], value: 1000 };
  expect(points(e, { low: 1000, high: 1000 })).toBe(100);
  expect(points(e, { low: 500, high: 1000 })).toBe(70);
  expect(points(e, { low: 100, high: 1e4 })).toBe(0);
  expect(points(e, { low: 1050, high: 1100 })).toBeLessThan(points(e, { low: 1000, high: 1100 }));
  // A belief with a normal shape in log space. The best half width is 1.28 standard deviations.
  const sd = 0.08;
  const belief = range(-400, 400).map((i) => i / 100);
  const expected = (half: number) => {
    let sum = 0;
    let weight = 0;
    for (const z of belief) {
      const w = Math.exp((-z * z) / 2);
      sum += w * points({ ...e, value: 1000 * 10 ** (z * sd) }, { low: 1000 / 10 ** (half * sd), high: 1000 * 10 ** (half * sd) });
      weight += w;
    }
    return sum / weight;
  };
  const best = range(2, 30).map((i) => i / 10).reduce((a, b) => (expected(b) > expected(a) ? b : a));
  expect(best).toBeGreaterThanOrEqual(1.1);
  expect(best).toBeLessThanOrEqual(1.4);
});

it('asks ten different questions, and judges the ranges', () => {
  for (const seed of range(1, 50)) expect(new Set(newEstimateGame(seed).items.map((e) => e.id)).size).toBe(QUESTIONS);
  const play = (f: (v: number, i: number) => { low: number; high: number }) => {
    let g = newEstimateGame(3);
    for (const [i, e] of g.items.entries()) g = giveRange(g, f(e.value, i));
    return reviewEstimates(g);
  };
  expect(play((v) => ({ low: v * 2, high: v * 3 })).notes[0]).toMatch(/too narrow/);
  expect(play((v) => ({ low: v / 9, high: v * 9 })).notes[0]).toMatch(/narrower/);
  expect(play((v, i) => (i < 2 ? { low: v * 2, high: v * 3 } : { low: v * 0.8, high: v * 1.2 }))).toMatchObject({ hits: 8 });
  // "6 or fewer in about 1 game of 8"
  const six = range(0, 6).reduce((p, k) => p + choose(10, k) * 0.8 ** k * 0.2 ** (10 - k), 0);
  expect(1 / six).toBeCloseTo(8, 0);
  const g = newEstimateGame(3);
  expect(giveRange(g, { low: 5, high: 2 })).toBe(g);
  expect(contains(g.items[0], { low: g.items[0].value, high: g.items[0].value })).toBe(true);
});

it('plays through, saves once, and shows the total next time', async () => {
  const view = await render(<EstimateScreen />);
  await fireEvent.press(await screen.findByLabelText('Start'));
  await fireEvent.press(await screen.findByLabelText('Check'));
  expect(screen.getByText(/Enter two numbers/)).toBeTruthy();
  for (let i = 0; i < QUESTIONS; i++) {
    await fireEvent.changeText(await screen.findByLabelText('Low end'), '1');
    await fireEvent.changeText(screen.getByLabelText('High end'), '100m');
    await fireEvent.press(screen.getByLabelText('Check'));
    expect(await screen.findByText('Inside your range')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/^(Next|See the result)$/));
  }
  expect(await screen.findByLabelText('10 of 10 ranges held the answer')).toBeTruthy();
  await waitFor(async () => expect(await getDrills('estimate')).toHaveLength(1));
  await view.unmount();
  await render(<EstimateScreen />);
  expect(await screen.findByText(/10 of 10 ranges held the answer, 100%/)).toBeTruthy();
  expect(searchTitles('fermi')[0].open.pathname).toBe('/quant/estimate');
});
