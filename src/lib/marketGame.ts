// The market-making game: quote a bid and an ask on the sum of hidden dice,
// trade against players who may know the answer, and learn from the review.

import { seededRandom } from '@/lib/shuffle';

export const DICE = 6;
export const ROUNDS = DICE;
/** Share of visitors who know the final sum. */
export const INFORMED = 0.35;
export const MAX_WIDTH = 10;

export type Side = 'buy' | 'sell';
export type Trade = { round: number; /** What the visitor did. */ side: Side; price: number; size: number; informed: boolean };
export type Quote = { bid: number; ask: number };
export type RoundLog = { quote: Quote; fair: number; trade: Trade | null };
export type MarketGame = { seed: number; dice: number[]; log: RoundLog[] };

export function newMarketGame(seed: number): MarketGame {
  const rng = seededRandom(seed);
  return { seed, dice: Array.from({ length: DICE }, () => 1 + Math.floor(rng() * 6)), log: [] };
}

export const finalValue = (g: MarketGame) => g.dice.reduce((a, b) => a + b, 0);
/** One die is turned over after each round. */
export const shownDice = (g: MarketGame) => g.dice.slice(0, g.log.length);
export const isOver = (g: MarketGame) => g.log.length >= ROUNDS;

/** Average of the sum, given the dice that can be seen. */
export function fairValue(g: MarketGame): number {
  const shown = shownDice(g);
  return shown.reduce((a, b) => a + b, 0) + 3.5 * (DICE - shown.length);
}
/** Standard deviation of what is still hidden. */
export const uncertainty = (g: MarketGame) => Math.sqrt((35 / 12) * (DICE - g.log.length));

export function quoteProblem(q: { bid: number | null; ask: number | null }): string | null {
  if (q.bid === null || q.ask === null) return 'Enter both prices.';
  if (q.ask <= q.bid) return 'The ask must be above the bid.';
  if (q.ask - q.bid > MAX_WIDTH) return `Keep the prices at most ${MAX_WIDTH} apart, or nobody would call it a market.`;
  return null;
}

/** Play one round with a valid quote. Deterministic for a seed. */
export function playRound(g: MarketGame, quote: Quote): MarketGame {
  const round = g.log.length;
  const rng = seededRandom(g.seed + 7919 * (round + 1));
  const informed = rng() < INFORMED;
  const value = finalValue(g);
  const fair = fairValue(g);
  let side: Side | null = null;
  if (informed) {
    if (value > quote.ask) side = 'buy';
    else if (value < quote.bid) side = 'sell';
  } else {
    // Others have their own reasons to trade, and like a price near fair.
    const wants: Side = rng() < 0.5 ? 'buy' : 'sell';
    const cost = wants === 'buy' ? quote.ask - fair : fair - quote.bid;
    if (cost <= 1 + rng() * 5) side = wants;
  }
  const trade = side && { round, side, price: side === 'buy' ? quote.ask : quote.bid, size: 1 + Math.floor(rng() * 3), informed };
  return { ...g, log: [...g.log, { quote, fair, trade }] };
}

/** Units held; negative means short. */
export const position = (g: MarketGame) => g.log.reduce((n, r) => n + (r.trade ? (r.trade.side === 'sell' ? r.trade.size : -r.trade.size) : 0), 0);
export const cash = (g: MarketGame) => g.log.reduce((n, r) => n + (r.trade ? (r.trade.side === 'buy' ? 1 : -1) * r.trade.price * r.trade.size : 0), 0);
/** Profit if the position were settled at a price. */
export const profitAt = (g: MarketGame, price: number) => cash(g) + position(g) * price;

export type Review = { profit: number; toRandom: number; toInformed: number; maxPosition: number; notes: string[] };

export function reviewMarket(g: MarketGame): Review {
  const value = finalValue(g);
  const gain = (t: Trade) => (t.side === 'buy' ? t.price - value : value - t.price) * t.size;
  const trades = g.log.flatMap((r) => (r.trade ? [r.trade] : []));
  const total = (list: Trade[]) => list.reduce((n, t) => n + gain(t), 0);
  let held = 0;
  let maxPosition = 0;
  const notes: string[] = [];
  g.log.forEach((r, i) => {
    const n = i + 1;
    const { bid, ask } = r.quote;
    if (bid > r.fair || ask < r.fair) notes.push(`Round ${n}: ${bid} at ${ask} did not include the fair value of ${r.fair}, so one side was a gift.`);
    const before = held;
    if (r.trade) held += r.trade.side === 'sell' ? r.trade.size : -r.trade.size;
    maxPosition = Math.max(maxPosition, Math.abs(held));
    // With a large position, the middle of the quote should lean the other way.
    const lean = (bid + ask) / 2 - r.fair;
    if (Math.abs(before) >= 4 && Math.sign(lean) === Math.sign(before) && Math.abs(lean) >= 0.5)
      notes.push(`Round ${n}: you were ${before > 0 ? 'long' : 'short'} ${Math.abs(before)}, and moved your prices ${lean > 0 ? 'up' : 'down'}, which makes the position more likely to grow.`);
  });
  const averageWidth = g.log.reduce((n, r) => n + r.quote.ask - r.quote.bid, 0) / g.log.length;
  if (trades.length <= 1) notes.push('Hardly anyone traded. A narrower quote near fair value would bring visitors.');
  const late = g.log.slice(-2);
  const early = g.log.slice(0, 2);
  const width = (rs: RoundLog[]) => rs.reduce((n, r) => n + r.quote.ask - r.quote.bid, 0) / rs.length;
  if (width(late) >= width(early)) notes.push('Your quotes did not get narrower as dice were shown, although there was less to be unsure about.');
  if (averageWidth < 2) notes.push('Very narrow quotes earn little from random visitors, and lose to those who know the sum.');
  if (notes.length === 0) notes.push('Your quotes included fair value, narrowed as you learned more, and leaned against your position. That is the job.');
  return { profit: total(trades), toRandom: total(trades.filter((t) => !t.informed)), toInformed: total(trades.filter((t) => t.informed)), maxPosition, notes };
}
