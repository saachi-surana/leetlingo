// Tools for checking quant answers: exact fractions, enumeration, small linear
// systems, and seeded simulation for what cannot be computed exactly.

/** Exact fraction on BigInt. */
export class Frac {
  constructor(n, d = 1n) {
    n = BigInt(n);
    d = BigInt(d);
    if (d === 0n) throw new Error('zero denominator');
    if (d < 0n) [n, d] = [-n, -d];
    let [a, b] = [n < 0n ? -n : n, d];
    while (b) [a, b] = [b, a % b];
    this.n = n / (a || 1n);
    this.d = d / (a || 1n);
  }
  static of(x) {
    if (x instanceof Frac) return x;
    if (typeof x === 'number' && !Number.isInteger(x)) throw new Error(`${x} is not exact: use F(n, d)`);
    return new Frac(x);
  }
  plus(o) { o = Frac.of(o); return new Frac(this.n * o.d + o.n * this.d, this.d * o.d); }
  minus(o) { o = Frac.of(o); return new Frac(this.n * o.d - o.n * this.d, this.d * o.d); }
  times(o) { o = Frac.of(o); return new Frac(this.n * o.n, this.d * o.d); }
  over(o) { o = Frac.of(o); return new Frac(this.n * o.d, this.d * o.n); }
  pow(k) { return new Frac(this.n ** BigInt(k), this.d ** BigInt(k)); }
  valueOf() { return Number(this.n) / Number(this.d); }
  toString() { return this.d === 1n ? `${this.n}` : `${this.n}/${this.d}`; }
}
export const F = (n, d = 1) => new Frac(n, d);
export const sum = (list, f = (x) => x) => list.reduce((acc, x, i) => acc.plus(f(x, i)), F(0));

export const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
export const fact = (n) => range(1, n).reduce((p, k) => p * BigInt(k), 1n);
export const choose = (n, k) => (k < 0 || k > n ? 0n : fact(n) / (fact(k) * fact(n - k)));

/** Every combination of one item from each list. */
export const product = (...lists) => lists.reduce((acc, l) => acc.flatMap((a) => l.map((x) => [...a, x])), [[]]);
export const dice = (n, sides = 6) => product(...Array(n).fill(range(1, sides)));
export const coins = (n) => product(...Array(n).fill(['H', 'T']));
export function permutations(items) {
  if (items.length <= 1) return [items];
  return items.flatMap((x, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((p) => [x, ...p]));
}
export function subsets(items, k) {
  if (k === 0) return [[]];
  return items.flatMap((x, i) => subsets(items.slice(i + 1), k - 1).map((s) => [x, ...s]));
}
/** A 52-card deck as { rank: 1-13, suit: 0-3 }. */
export const deck = () => product(range(1, 13), range(0, 3)).map(([rank, suit]) => ({ rank, suit }));

/** Probability of an event, or given another event, over equally likely outcomes. */
export function prob(space, event, given = () => true) {
  const inside = space.filter(given);
  return F(inside.filter(event).length, inside.length);
}
/** Mean of a value over equally likely outcomes. */
export const mean = (space, value) => sum(space, value).over(space.length);
export const variance = (space, value) => mean(space, (x) => Frac.of(value(x)).pow(2)).minus(mean(space, value).pow(2));
export const covariance = (space, a, b) => mean(space, (x) => Frac.of(a(x)).times(b(x))).minus(mean(space, a).times(mean(space, b)));

/** Solve A x = b exactly by elimination. */
export function solve(A, b) {
  const n = A.length;
  const m = A.map((row, i) => [...row, b[i]].map(Frac.of));
  for (let c = 0; c < n; c++) {
    const p = m.findIndex((row, r) => r >= c && row[c].n !== 0n);
    if (p < 0) throw new Error('no unique solution');
    [m[c], m[p]] = [m[p], m[c]];
    m[c] = m[c].map((x) => x.over(m[c][c]));
    for (let r = 0; r < n; r++) if (r !== c) m[r] = m[r].map((x, k) => x.minus(m[r][c].times(m[c][k])));
  }
  return m.map((row) => row[n]);
}

/** Same generator as the app (mulberry32). */
export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Average of `trial(rng)` over many runs, with its standard error. */
export function simulate(trial, { runs = 200_000, seed = 1 } = {}) {
  const rng = random(seed);
  let total = 0;
  let squares = 0;
  for (let i = 0; i < runs; i++) {
    const x = Number(trial(rng));
    total += x;
    squares += x * x;
  }
  const m = total / runs;
  return { value: m, error: Math.sqrt(Math.max(0, squares / runs - m * m) / runs) };
}

/** Area under the standard normal curve to the left of z, by Simpson's rule. */
export function normalCdf(z) {
  const f = (x) => Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI);
  const n = 2000;
  const h = z / n;
  let s = f(0) + f(z);
  for (let i = 1; i < n; i++) s += f(i * h) * (i % 2 ? 4 : 2);
  return 0.5 + (s * h) / 3;
}
/** The largest value of f on a grid, as { x, y }. */
export function maximize(f, from, to, steps = 100_000) {
  let best = { x: from, y: -Infinity };
  for (let i = 0; i <= steps; i++) {
    const x = from + ((to - from) * i) / steps;
    const y = Number(f(x));
    if (y > best.y) best = { x, y };
  }
  return best;
}
/** Integral of f from a to b by Simpson's rule. Split the range where f has a corner. */
export function integrate(f, a, b, n = 1000) {
  const h = (b - a) / n;
  let s = f(a) + f(b);
  for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2);
  return (s * h) / 3;
}
/** Where f crosses zero between a and b. */
export function root(f, a, b) {
  const low = f(a) < 0;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (f(m) < 0 === low) a = m;
    else b = m;
  }
  return (a + b) / 2;
}
/** Expected steps to leave the states: `next(state)` lists [probability, state], and unknown states are the end. */
export function steps(states, next, start) {
  const at = new Map(states.map((s, i) => [String(s), i]));
  const A = states.map((_, i) => states.map((__, j) => F(i === j ? 1 : 0)));
  states.forEach((s, i) => {
    for (const [p, t] of next(s)) if (at.has(String(t))) A[i][at.get(String(t))] = A[i][at.get(String(t))].minus(p);
  });
  return solve(A, states.map(() => 1))[at.get(String(start))];
}
