// A small poker-style game with play money. Ten cards, numbered 1 to 10; you
// and one opponent get one each, and the higher card wins. The opponent's habit
// is known, so every decision has an exact value: pot odds against the chance
// of winning, given what the opponent just did.

import { seededRandom } from '@/lib/shuffle';

export const HANDS = 10;
const CARDS = Array.from({ length: 10 }, (_, i) => i + 1);

type Base = { you: number; other: number; pot: number; bet: number };
export type Hand =
  /** The opponent bet. They bet with `from` or higher, and bluff with `bluffTo` or lower. */
  | (Base & { kind: 'facing'; from: number; bluffTo: number })
  /** You act first. The opponent calls with `from` or higher, and folds the rest. */
  | (Base & { kind: 'acting'; from: number });
export type Move = 'call' | 'fold' | 'bet' | 'check';
export type Played = { hand: Hand; move: Move; result: number };
export type PokerGame = { seed: number; hands: Hand[]; played: Played[] };

const others = (h: Hand) => CARDS.filter((c) => c !== h.you);
/** Cards the opponent can hold, given what they did. */
export const possible = (h: Hand) => (h.kind === 'facing' ? others(h).filter((c) => c >= h.from || c <= h.bluffTo) : others(h));
const share = (cards: number[], test: (c: number) => boolean) => (cards.length ? cards.filter(test).length / cards.length : 0);

/** The chance that your card is higher, given what the opponent did. */
export const winChance = (h: Hand) => share(possible(h), (c) => c < h.you);
/** What a call must win at least this often to be worth it. */
export const potOdds = (h: Hand) => h.bet / (h.pot + 2 * h.bet);

/** Expected money from here on. What is already in the pot belongs to no one. */
export function value(h: Hand, move: Move): number {
  if (move === 'fold') return 0;
  const p = winChance(h);
  if (move === 'call') return p * (h.pot + h.bet) - (1 - p) * h.bet;
  if (move === 'check') return p * h.pot;
  const calls = others(h).filter((c) => c >= (h.kind === 'acting' ? h.from : 0));
  const called = calls.length / others(h).length;
  const ahead = share(calls, (c) => c < h.you);
  return (1 - called) * h.pot + called * (ahead * (h.pot + h.bet) - (1 - ahead) * h.bet);
}
export const moves = (h: Hand): [Move, Move] => (h.kind === 'facing' ? ['call', 'fold'] : ['bet', 'check']);
export const bestMove = (h: Hand): Move => {
  const [a, b] = moves(h);
  return value(h, a) > value(h, b) ? a : b;
};
/** Expected money given away by a move. */
export const cost = (h: Hand, move: Move) => value(h, bestMove(h)) - value(h, move);

export function newPokerGame(seed: number): PokerGame {
  const rng = seededRandom(seed);
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rng() * list.length)];
  const hands: Hand[] = [];
  while (hands.length < HANDS) {
    const you = pick(CARDS);
    const pot = pick([4, 6, 8, 10, 12]);
    const bet = pot * pick([0.5, 1, 1, 1.5]);
    // Three in five hands face a bet, which is where pot odds are used.
    const draft: Hand =
      hands.length % 5 < 3
        ? { kind: 'facing', you, other: 0, pot, bet, from: pick([6, 7, 8]), bluffTo: pick([0, 1, 2, 3]) }
        : { kind: 'acting', you, other: 0, pot, bet, from: pick([5, 6, 7, 8]) };
    // Nothing to weigh up when a call always or never wins.
    if (draft.kind === 'facing' && [0, 1].includes(winChance(draft))) continue;
    // Skip near ties, where either move is fine and nothing is learned.
    const [a, b] = moves(draft);
    if (Math.abs(value(draft, a) - value(draft, b)) < 0.4) continue;
    hands.push({ ...draft, other: pick(possible(draft)) });
  }
  return { seed, hands, played: [] };
}
export const nextHand = (g: PokerGame): Hand | undefined => g.hands[g.played.length];

function outcome(h: Hand, move: Move): number {
  const wins = h.you > h.other;
  if (move === 'fold') return 0;
  if (move === 'check') return wins ? h.pot : 0;
  if (move === 'bet' && h.kind === 'acting' && h.other < h.from) return h.pot;
  return wins ? h.pot + h.bet : -h.bet;
}
export function playHand(g: PokerGame, move: Move): PokerGame {
  const hand = nextHand(g);
  if (!hand || !moves(hand).includes(move)) return g;
  return { ...g, played: [...g.played, { hand, move, result: outcome(hand, move) }] };
}

export function reviewPoker(g: PokerGame) {
  const wrong = g.played.filter((p) => cost(p.hand, p.move) > 1e-9);
  const count = (move: Move) => wrong.filter((p) => p.move === move).length;
  const notes: string[] = [];
  if (count('call')) notes.push('You called where the price was too high. Compare your chance of winning with the pot odds, not with 50%.');
  if (count('fold')) notes.push('You folded hands that were worth a call. A big pot makes a weak hand worth a small price.');
  if (count('bet')) notes.push('You bet where checking was better. A bet needs worse cards that call, or better cards that fold.');
  if (count('check')) notes.push('You checked where a bet was better. If enough hands fold, a bet earns money even with a low card.');
  if (notes.length === 0) notes.push('Every decision was right. Whatever the cards did, you would win this way in the long run.');
  return {
    result: g.played.reduce((n, p) => n + p.result, 0),
    right: g.played.length - wrong.length,
    given: g.played.reduce((n, p) => n + cost(p.hand, p.move), 0),
    notes,
  };
}
