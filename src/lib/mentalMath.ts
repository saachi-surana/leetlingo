// Generated mental math questions, with difficulty that follows the learner.

export const MATH_TYPES = [
  { id: 'add', title: 'Add and subtract' },
  { id: 'multiply', title: 'Multiply' },
  { id: 'divide', title: 'Divide' },
  { id: 'fractions', title: 'Fractions' },
  { id: 'percent', title: 'Percentages' },
  { id: 'squares', title: 'Squares' },
  { id: 'estimate', title: 'Estimate' },
  { id: 'sequence', title: 'Sequences' },
] as const;
export type MathType = (typeof MATH_TYPES)[number]['id'];
export const MIN_LEVEL = 1;
export const MAX_LEVEL = 5;

export type MathQuestion = {
  type: MathType;
  level: number;
  text: string;
  answer: number;
  /** Accepted absolute difference; above zero only for estimates and rounding. */
  tolerance: number;
  /** How to show the answer, when a plain number is not the clearest. */
  answerText?: string;
};

type Rng = () => number;
const int = (rng: Rng, a: number, b: number) => a + Math.floor(rng() * (b - a + 1));
const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)];
const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
/** Removes floating-point dust, such as 0.1 + 0.2. */
const clean = (x: number) => Number(x.toFixed(6));
const signed = (n: number) => (n < 0 ? `(${n})` : `${n}`);

const GENERATORS: Record<MathType, (rng: Rng, level: number) => Omit<MathQuestion, 'type' | 'level'>> = {
  add(rng, level) {
    const max = [20, 100, 1000, 10000, 1000][level - 1];
    const decimals = level === 5 ? 100 : 1;
    const a = int(rng, max / 5, max * decimals) / decimals;
    const b = int(rng, max / 10, (max * decimals) / 2) / decimals;
    const minus = rng() < 0.5;
    return { text: `${a} ${minus ? '−' : '+'} ${b}`, answer: clean(minus ? a - b : a + b), tolerance: 0 };
  },
  multiply(rng, level) {
    const [a, b] = [
      () => [int(rng, 2, 9), int(rng, 3, 12)],
      () => [int(rng, 3, 9), int(rng, 13, 49)],
      () => [int(rng, 11, 25), int(rng, 11, 40)],
      () => [int(rng, 21, 99), int(rng, 21, 99)],
      () => [int(rng, 11, 99) / 10, int(rng, 12, 99)],
    ][level - 1]();
    return { text: `${a} × ${b}`, answer: clean(a * b), tolerance: 0 };
  },
  divide(rng, level) {
    const [d, q] = [
      () => [int(rng, 2, 9), int(rng, 3, 12)],
      () => [int(rng, 3, 9), int(rng, 13, 60)],
      () => [int(rng, 11, 25), int(rng, 6, 40)],
      () => [int(rng, 12, 60), int(rng, 21, 99)],
      () => [pick(rng, [4, 5, 8, 16, 20, 25]), int(rng, 11, 199) / 4],
    ][level - 1]();
    return { text: `${clean(d * q)} ÷ ${d}`, answer: clean(q), tolerance: 0 };
  },
  fractions(rng, level) {
    const max = [6, 8, 10, 12, 15][level - 1];
    let [b, d] = [int(rng, 2, max), int(rng, 2, max)];
    if (level === 1) d = b;
    const [a, c] = [int(rng, 1, b - 1), int(rng, 1, d - 1)];
    const op = pick(rng, level < 3 ? ['+', '−'] : ['+', '−', '×', '÷']);
    const [n, m] = op === '+' ? [a * d + c * b, b * d] : op === '−' ? [a * d - c * b, b * d] : op === '×' ? [a * c, b * d] : [a * d, b * c];
    const g = gcd(Math.abs(n), m) || 1;
    const text = m / g === 1 ? `${n / g}` : `${n / g}/${m / g}`;
    // A decimal is fine if it is right to three places.
    return { text: `${a}/${b} ${op} ${c}/${d}`, answer: n / m, tolerance: m / g === 1 ? 0 : 0.0006, answerText: text };
  },
  percent(rng, level) {
    if (level === 5) {
      const up = int(rng, 1, 9) * 10;
      const down = int(rng, 1, 9) * 10;
      return { text: `Up ${up}%, then down ${down}%. Overall change in %?`, answer: clean((1 + up / 100) * (1 - down / 100) * 100 - 100), tolerance: 0 };
    }
    const p = pick(rng, [[10, 20, 25, 50], [5, 15, 30, 75], [12, 35, 45, 60, 85], [7, 13, 18, 37, 62.5]][level - 1]);
    const base = int(rng, 2, [20, 40, 60, 90][level - 1]) * [20, 20, 20, 10][level - 1];
    return { text: `${p}% of ${base}`, answer: clean((p * base) / 100), tolerance: 0 };
  },
  squares(rng, level) {
    const [from, to] = [[4, 12], [11, 20], [15, 35], [31, 65], [51, 99]][level - 1];
    const n = int(rng, from, to);
    if (level > 1 && rng() < 0.3) return { text: `√${n * n}`, answer: n, tolerance: 0 };
    return { text: `${n}²`, answer: n * n, tolerance: 0 };
  },
  estimate(rng, level) {
    const digits = [2, 3, 3, 4, 4][level - 1];
    const a = int(rng, 10 ** (digits - 1) + 1, 10 ** digits - 1);
    const b = int(rng, 11, [60, 99, 400, 900, 900][level - 1]);
    const divide = level > 1 && rng() < 0.4;
    const answer = divide ? a / b : a * b;
    const percent = [10, 8, 5, 5, 3][level - 1];
    return { text: `${a} ${divide ? '÷' : '×'} ${b}, within ${percent}%`, answer: clean(answer), tolerance: (answer * percent) / 100, answerText: `about ${Number(answer.toPrecision(4))}` };
  },
  sequence(rng, level) {
    const start = int(rng, 1, 12);
    const step = int(rng, 2, 4 + 2 * level);
    const kinds: ((i: number) => number)[][] = [
      [(i) => start + step * i],
      [(i) => start + step * i, (i) => start * 2 ** i],
      [(i) => start * 3 ** i, (i) => start + step * i + (i * (i - 1)) / 2],
      [(i) => (i + start) ** 2, (i) => start + (step * (i * (i + 1))) / 2],
      [(i) => (i + start) ** 2 - step, (i) => (i % 2 ? -1 : 1) * (start + step * i), (i) => i * (i + start)],
    ];
    const term = pick(rng, kinds[level - 1]);
    return { text: `${[0, 1, 2, 3, 4].map((i) => signed(term(i)).replace(/[()]/g, '')).join(', ')}, ?`, answer: term(5), tolerance: 0 };
  },
};

export function makeQuestion(type: MathType, level: number, rng: Rng): MathQuestion {
  const l = Math.max(MIN_LEVEL, Math.min(MAX_LEVEL, Math.round(level)));
  return { type, level: l, ...GENERATORS[type](rng, l) };
}

export const isRight = (q: MathQuestion, value: number | null) =>
  value !== null && Math.abs(value - q.answer) <= q.tolerance + 1e-9 * Math.max(1, Math.abs(q.answer));

/** Skill per type, 1 to 5 with fractions in between. */
export type Levels = Partial<Record<MathType, number>>;
export const START_LEVEL = 1.5;
/** Answering faster than this many seconds means the level is too easy. */
const FAST_SECONDS = 6;

export function adjustLevel(level: number, correct: boolean, seconds: number): number {
  const change = !correct ? -0.4 : seconds <= FAST_SECONDS ? 0.25 : seconds <= FAST_SECONDS * 2.5 ? 0.1 : 0;
  return Math.round(Math.max(MIN_LEVEL, Math.min(MAX_LEVEL, level + change)) * 100) / 100;
}

export type MathMode = { id: string; title: string; blurb: string; seconds: number | null; questions: number | null; penalty: number };
export const MATH_MODES: MathMode[] = [
  { id: 'practice', title: 'Practice', blurb: '20 questions, no clock', seconds: null, questions: 20, penalty: 0 },
  { id: 'sprint', title: 'Sprint', blurb: '2 minutes, as many as you can', seconds: 120, questions: null, penalty: 0 },
  { id: 'test', title: 'Test', blurb: '80 questions in 8 minutes; a wrong answer costs a point', seconds: 480, questions: 80, penalty: 1 },
];

export type MathAnswer = { type: MathType; correct: boolean; seconds: number };
export function summarize(answers: readonly MathAnswer[], mode: MathMode) {
  const correct = answers.filter((a) => a.correct).length;
  const byType: Partial<Record<MathType, { correct: number; total: number }>> = {};
  for (const a of answers) {
    const t = (byType[a.type] ??= { correct: 0, total: 0 });
    t.total++;
    if (a.correct) t.correct++;
  }
  return { correct, total: answers.length, score: correct - mode.penalty * (answers.length - correct), byType };
}
