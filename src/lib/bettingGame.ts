// The betting game: twenty bets with known chances and play money. The only
// decision is how much to stake.

import { seededRandom } from '@/lib/shuffle';

export const BETS = 20;
export const START_MONEY = 100;

export type Bet = { p: number; odds: number };
export type PlacedBet = Bet & { fraction: number; won: boolean };
export type BettingGame = { seed: number; bets: Bet[]; placed: PlacedBet[] };

/** Expected profit per dollar staked. */
export const edge = (b: Bet) => b.p * b.odds - (1 - b.p);
/** The stake that makes money grow fastest, never below zero. */
export const kelly = (b: Bet) => Math.max(0, edge(b) / b.odds);

const ODDS = [0.5, 1, 1, 1.5, 2, 3, 4];

export function newBettingGame(seed: number): BettingGame {
  const rng = seededRandom(seed);
  const bets = Array.from({ length: BETS }, () => {
    const odds = ODDS[Math.floor(rng() * ODDS.length)];
    // From 8 points below break even to 14 above, in whole percent.
    const p = Math.round(100 * (1 / (1 + odds)) + (rng() * 22 - 8)) / 100;
    return { p: Math.min(0.95, Math.max(0.05, p)), odds };
  });
  return { seed, bets, placed: [] };
}

export const nextBet = (g: BettingGame): Bet | undefined => g.bets[g.placed.length];

export function placeBet(g: BettingGame, fraction: number): BettingGame {
  const bet = nextBet(g);
  if (!bet) return g;
  const won = seededRandom(g.seed + 104729 * (g.placed.length + 1))() < bet.p;
  return { ...g, placed: [...g.placed, { ...bet, fraction: Math.min(1, Math.max(0, fraction)), won }] };
}

/** Money after each bet, for any way of choosing the stake. */
export function moneyPath(placed: readonly PlacedBet[], stake: (b: PlacedBet) => number = (b) => b.fraction): number[] {
  const path = [START_MONEY];
  for (const b of placed) path.push(path[path.length - 1] * (b.won ? 1 + stake(b) * b.odds : 1 - stake(b)));
  return path;
}
export const money = (g: BettingGame) => moneyPath(g.placed).at(-1)!;

export function reviewBetting(g: BettingGame) {
  const bad = g.placed.filter((b) => edge(b) <= 0.0001 && b.fraction > 0);
  const over = g.placed.filter((b) => kelly(b) > 0 && b.fraction > 2 * kelly(b));
  const missed = g.placed.filter((b) => edge(b) > 0.02 && b.fraction === 0);
  const notes: string[] = [];
  if (bad.length) notes.push(`You staked money on ${bad.length} bet${bad.length === 1 ? '' : 's'} without an edge. The right stake there is zero.`);
  if (over.length) notes.push(`${over.length} stake${over.length === 1 ? ' was' : 's were'} more than twice Kelly. Beyond that point, even good bets shrink your money over time.`);
  if (missed.length) notes.push(`You passed on ${missed.length} good bet${missed.length === 1 ? '' : 's'}. A small stake would have been worth it.`);
  if (notes.length === 0) notes.push('You bet only with an edge, and never too much. Whatever the result, the decisions were good.');
  return {
    final: money(g),
    kelly: moneyPath(g.placed, kelly).at(-1)!,
    halfKelly: moneyPath(g.placed, (b) => kelly(b) / 2).at(-1)!,
    goodDecisions: g.placed.filter((b) => !bad.includes(b) && !over.includes(b) && !missed.includes(b)).length,
    notes,
  };
}
