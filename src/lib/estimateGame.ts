// "Give a range that you are 80% sure of." Teaches how sure to be. Every answer
// is a calculation, never a statistic, so none of them can go out of date.

import { parseNumber } from '@/lib/grading';
import { seededRandom, shuffled } from '@/lib/shuffle';

export type Estimate = { id: string; ask: string; value: number; /** Shown after the answer. */ how: string };
export type Range = { low: number; high: number };
export type EstimateGame = { seed: number; items: Estimate[]; given: Range[] };

export const QUESTIONS = 10;
export const SURE = 0.8;

export const ESTIMATES: Estimate[] = [
  { id: 'week-seconds', ask: 'How many seconds are in a week?', value: 604_800, how: '86,400 a day. Call it 90,000 × 7 = 630,000, then come down a little.' },
  { id: 'year-seconds', ask: 'How many seconds are in a year of 365 days?', value: 31_536_000, how: 'About 86,400 × 365. A good one to remember: roughly 30 million.' },
  { id: 'month-minutes', ask: 'How many minutes are in a month of 30 days?', value: 43_200, how: '1,440 a day × 30.' },
  { id: 'life-days', ask: 'How many days are in 80 years, at 365.25 days a year?', value: 29_220, how: '80 × 365 = 29,200, and 20 leap days.' },
  { id: 'count-million', ask: 'You count to a million, one number a second, without a break. How many hours does it take?', value: 1_000_000 / 3600, how: '1,000,000 ÷ 3,600. That is about 278 hours, or eleven and a half days.' },
  { id: 'two-20', ask: 'What is 2 to the power of 20?', value: 1_048_576, how: '2¹⁰ is about a thousand, so 2²⁰ is about a million, and 2.4% more for each thousand.' },
  { id: 'three-12', ask: 'What is 3 to the power of 12?', value: 531_441, how: '3⁴ = 81, so 81³. 80³ is 512,000, and the true number is about 4% higher.' },
  { id: 'seventeen-4', ask: 'What is 17 to the power of 4?', value: 83_521, how: '17² = 289. Then 289², a little under 290² = 84,100.' },
  { id: 'letters-4', ask: 'How many codes of 4 letters are there, with 26 letters to choose from? Letters may repeat.', value: 456_976, how: '26² = 676. Then 676², a little under 680² = 462,400.' },
  { id: 'nine-factorial', ask: 'What is 9 factorial?', value: 362_880, how: '6! = 720. Then 7 × 8 × 9 = 504, and 720 × 500 = 360,000.' },
  { id: 'e-10', ask: 'What is e to the power of 10? (e = 2.718…)', value: Math.exp(10), how: 'e³ is about 20, so e⁹ is about 8,000, and one more e makes 22,000.' },
  { id: 'root-2m', ask: 'What is the square root of 2,000,000?', value: Math.sqrt(2e6), how: 'The root of a million is 1,000, and the root of 2 is 1.414.' },
  { id: 'poker-hands', ask: 'How many different 5-card hands are there from a deck of 52?', value: 2_598_960, how: '52 × 51 × 50 × 49 × 48 is about 312 million. Divide by 120.' },
  { id: 'twenty-choose-10', ask: 'In how many ways can you choose 10 people out of 20?', value: 184_756, how: '2²⁰ is about a million subsets, and about 18% of them have exactly 10 people.' },
  { id: 'grid-paths', ask: 'You walk from one corner of a grid to the opposite one, with 8 steps right and 8 steps up. How many routes are there?', value: 12_870, how: '16 choose 8. There are 2¹⁶ = 65,536 orders of steps, and about 20% have 8 of each.' },
  { id: 'round-table', ask: 'In how many ways can 8 people sit at a round table, if only the order around it matters? Mirror images count as different.', value: 5_040, how: 'Fix one person, and order the other 7: 7! = 5,040.' },
  { id: 'handshakes', ask: 'Each of 200 people shakes hands with every other one once. How many handshakes?', value: 19_900, how: '200 × 199 ÷ 2.' },
  { id: 'different-digits', ask: 'How many 5-digit numbers have five different digits?', value: 27_216, how: '9 choices for the first digit, then 9 × 8 × 7 × 6.' },
  { id: 'chess-squares', ask: 'How many squares of all sizes are on an 8 by 8 chessboard?', value: 204, how: '64 + 49 + 36 + 25 + 16 + 9 + 4 + 1.' },
  { id: 'sum-365', ask: 'What is the sum of all whole numbers from 1 to 365?', value: 66_795, how: '365 × 366 ÷ 2, or 365 numbers with an average of 183.' },
  { id: 'squares-100', ask: 'What is the sum of the squares 1² + 2² + … + 100²?', value: 338_350, how: 'About 100³ ÷ 3 = 333,333, and a little more.' },
  { id: 'primes-1000', ask: 'How many prime numbers are below 1,000?', value: 168, how: 'Near n, about 1 in ln(n) numbers is prime. 1,000 ÷ 6.9 is 145, and the true number is a little higher.' },
  { id: 'primes-10000', ask: 'How many prime numbers are below 10,000?', value: 1_229, how: '10,000 ÷ ln(10,000) is about 1,090. This rule comes out a little low.' },
  { id: 'digits-2-1000', ask: 'How many digits does 2 to the power of 1,000 have?', value: 302, how: '1,000 × 0.301 = 301, then round up. 0.301 is the base-10 logarithm of 2.' },
  { id: 'digits-100-factorial', ask: 'How many digits does 100 factorial have?', value: 158, how: 'The 100 factors are about 38 on average when multiplied, and 38 has a logarithm of 1.58.' },
  { id: 'zeros-1000-factorial', ask: 'How many zeros are at the end of 1,000 factorial?', value: 249, how: 'One for each factor 5: 200 + 40 + 8 + 1.' },
  { id: 'growth-7', ask: 'You put away $1,000 at 7% a year. How many dollars is it after 30 years?', value: 1000 * 1.07 ** 30, how: 'At 7%, money doubles in about 10 years. Three times makes 8,000, and the truth is a little less.' },
  { id: 'growth-daily', ask: '$100 grows by 1% every day for 365 days. How many dollars is it then?', value: 100 * 1.01 ** 365, how: '1.01³⁶⁵ is close to e to the power of 3.63, which is about 38.' },
  { id: 'double-3', ask: 'How many years does it take to double your money at 3% a year?', value: Math.log(2) / Math.log(1.03), how: 'The rule of 72: 72 ÷ 3 = 24. The exact answer is 23.4.' },
  { id: 'all-faces', ask: 'You roll a die until you have seen all six faces. How many rolls does it take on average?', value: 14.7, how: '6/6 + 6/5 + 6/4 + 6/3 + 6/2 + 6/1.' },
  { id: 'stickers-50', ask: 'Each pack holds one of 50 stickers, all equally likely. How many packs until you have them all, on average?', value: 50 * Array.from({ length: 50 }, (_, i) => 1 / (i + 1)).reduce((a, b) => a + b, 0), how: '50 × (1 + 1/2 + … + 1/50), and the sum is about ln(50) + 0.58 = 4.5.' },
  { id: 'five-heads', ask: 'How many flips of a fair coin does it take on average to see 5 heads in a row?', value: 62, how: '2 + 4 + 8 + 16 + 32. Much longer than most people guess.' },
  { id: 'first-ace', ask: 'You turn over cards from a shuffled deck of 52. Which card is the first ace, on average?', value: 53 / 5, how: 'The 4 aces cut the other 48 cards into 5 equal parts of 9.6. Then comes the ace.' },
  { id: 'birthday-30', ask: 'What is the chance, in percent, that two of 30 people share a birthday? (365 equally likely days)', value: 70.6316, how: 'There are 435 pairs. The chance of no match is about e to the power of −435/365 = 30%.' },
  { id: 'birthday-99', ask: 'How many people do you need for a 99% chance that two share a birthday? (365 equally likely days)', value: 57, how: 'You need about ln(100) × 365 = 1,680 pairs, which about 58 people have. The exact answer is 57.' },
  { id: 'distinct-birthdays', ask: 'In a group of 365 people, how many different birthdays are there on average? (365 equally likely days)', value: 365 * (1 - (364 / 365) ** 365), how: 'A day is missed by everyone with a chance of about 1/e = 37%. The other 63% are used.' },
  { id: 'six-in-10', ask: 'What is the chance, in percent, of at least one six in 10 rolls of a die?', value: 100 * (1 - (5 / 6) ** 10), how: '(5/6)¹⁰ is about 16%, so 84% is left.' },
  { id: 'fifty-heads', ask: 'What is the chance, in percent, of exactly 50 heads in 100 flips of a fair coin?', value: 7.9589, how: 'The standard deviation is 5, and the top of the bell curve is 0.4 ÷ 5 = 8%.' },
  { id: 'light-minute', ask: 'Light travels 299,792 km in a second. How many km does it travel in a minute?', value: 299_792 * 60, how: '300,000 × 60 = 18 million, and a touch less.' },
  { id: 'cube-litres', ask: 'How many litres fit in a cube with sides of 1.5 metres?', value: 3_375, how: '1.5³ = 3.375 cubic metres, with 1,000 litres in each.' },
];

export function newEstimateGame(seed: number): EstimateGame {
  return { seed, items: shuffled(ESTIMATES, seededRandom(seed)).slice(0, QUESTIONS), given: [] };
}
export const nextEstimate = (g: EstimateGame): Estimate | undefined => g.items[g.given.length];
export const giveRange = (g: EstimateGame, r: Range): EstimateGame => (nextEstimate(g) && r.low > 0 && r.high >= r.low ? { ...g, given: [...g.given, r] } : g);

/** "1.5m", "30 million", "2k" and everything parseNumber knows. */
export function parseAmount(text: string): number | null {
  const m = /^(.*?)\s*(k|thousand|m|mio|million|b|bn|billion)$/i.exec(text.trim());
  const n = parseNumber(m ? m[1] : text.trim().replace(/%$/, ''));
  if (n === null) return null;
  return m ? n * { k: 1e3, t: 1e3, m: 1e6, b: 1e9 }[m[2][0].toLowerCase() as 'k']! : n;
}

export function rangeProblem(low: number | null, high: number | null): string | null {
  if (low === null || high === null) return 'Enter two numbers. 1.5m and 30k work too.';
  if (low <= 0) return 'All answers are above 0, so the low end must be too.';
  if (high < low) return 'The high end must not be below the low end.';
  return null;
}

export const contains = (e: Estimate, r: Range) => e.value >= r.low && e.value <= r.high;

/**
 * 100 for the exact number, 0 for a range as wide as a factor of 10. A miss also
 * loses ten times its distance. With that price, saying what you are 80% sure of
 * is the best you can do: neither padding nor boasting pays.
 */
export function points(e: Estimate, r: Range): number {
  const width = Math.log10(r.high / r.low);
  const miss = e.value < r.low ? Math.log10(r.low / e.value) : e.value > r.high ? Math.log10(e.value / r.high) : 0;
  return Math.round(100 * Math.max(0, 1 - width - (2 / (1 - SURE)) * miss));
}

/** Large numbers in full, small ones with the digits that matter. */
export const showNumber = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: n < 100 ? 1 : 0 });

export function reviewEstimates(g: EstimateGame) {
  const hits = g.given.filter((r, i) => contains(g.items[i], r)).length;
  const score = Math.round(g.given.reduce((n, r, i) => n + points(g.items[i], r), 0) / g.given.length);
  const typical = [...g.given.map((r) => r.high / r.low)].sort((a, b) => a - b)[Math.floor(g.given.length / 2)];
  const notes: string[] = [];
  if (hits <= 6) notes.push(`You said 80%, and ${hits} of ${QUESTIONS} ranges held the answer. Your ranges were too narrow for how much you knew. Most people start this way.`);
  else if (hits === QUESTIONS && typical > 3) notes.push('Every range held the answer, but they were wide. If you were 80% sure, about 2 should miss. Try narrower ones.');
  else notes.push(`You said 80%, and ${hits} of ${QUESTIONS} ranges held the answer. That fits.`);
  notes.push('One game says little. Someone who judges perfectly at 80% still gets 6 or fewer in about 1 game of 8. Watch the total over many games.');
  return { hits, score, notes };
}
