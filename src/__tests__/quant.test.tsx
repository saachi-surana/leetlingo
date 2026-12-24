import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import BettingScreen from '@/app/quant/betting';
import MarketScreen from '@/app/quant/market';
import MathScreen from '@/app/quant/math';
import RoundScreen from '@/app/round';
import { getActivity } from '@/db/activity';
import { bestScores, getDrills } from '@/db/drills';
import { getSkillStats } from '@/db/lessons';
import { resetDbForTests } from '@/db/schema';
import { BETS, edge, kelly, moneyPath, newBettingGame, nextBet, placeBet, reviewBetting } from '@/lib/bettingGame';
import { parseNumber } from '@/lib/grading';
import { cash, fairValue, finalValue, isOver, newMarketGame, playRound, position, profitAt, quoteProblem, reviewMarket, ROUNDS, type Quote } from '@/lib/marketGame';
import { adjustLevel, isRight, makeQuestion, MATH_MODES, MATH_TYPES, MAX_LEVEL, summarize } from '@/lib/mentalMath';
import { MOCKS, QUANT_ROUNDS } from '@/lib/rounds';
import { seededRandom } from '@/lib/shuffle';

// Needs a real navigator; leave-guard.test.tsx covers it.
jest.mock('@/hooks/use-confirm-leave', () => ({ useConfirmLeave: () => () => jest.requireMock('expo-router').router.back() }));
const { __setParams } = jest.requireMock('expo-router');
beforeEach(() => resetDbForTests());

/** Work out a generated question from its text alone. */
function solve(text: string): number | null {
  const n = (s: string) => Number(s);
  let m;
  if ((m = /^(\d+)\/(\d+) ([+−×÷]) (\d+)\/(\d+)$/.exec(text))) {
    const [a, b] = [n(m[1]) / n(m[2]), n(m[4]) / n(m[5])];
    return { '+': a + b, '−': a - b, '×': a * b, '÷': a / b }[m[3]]!;
  }
  if ((m = /^([\d.]+) ([+−×÷]) ([\d.]+)/.exec(text))) {
    const [a, b] = [n(m[1]), n(m[3])];
    return { '+': a + b, '−': a - b, '×': a * b, '÷': a / b }[m[2]]!;
  }
  if ((m = /^([\d.]+)% of (\d+)$/.exec(text))) return (n(m[1]) * n(m[2])) / 100;
  if ((m = /^Up (\d+)%, then down (\d+)%/.exec(text))) return ((100 + n(m[1])) * (100 - n(m[2]))) / 100 - 100;
  if ((m = /^(\d+)²$/.exec(text))) return n(m[1]) ** 2;
  if ((m = /^√(\d+)$/.exec(text))) return Math.sqrt(n(m[1]));
  return null;
}

describe('mental math', () => {
  it.each(MATH_TYPES.map((t) => t.id))('%s questions are correct and finite at every level', (type) => {
    const rng = seededRandom(5);
    for (let level = 1; level <= MAX_LEVEL; level++)
      for (let i = 0; i < 300; i++) {
        const q = makeQuestion(type, level, rng);
        expect(Number.isFinite(q.answer)).toBe(true);
        expect(q.text).not.toMatch(/NaN|undefined|\d{3,}\.\d{5,}/);
        if (type !== 'sequence') expect([q.text, Math.abs(solve(q.text)! - q.answer) < 1e-3]).toEqual([q.text, true]);
        // What we show as the answer must itself be accepted.
        const shown = parseNumber((q.answerText ?? String(q.answer)).replace('about ', ''));
        expect([q.text, isRight(q, shown)]).toEqual([q.text, true]);
      }
  });
  it('raises the level for quick right answers, lowers it for misses, and stays in range', () => {
    expect(adjustLevel(2, true, 2)).toBeGreaterThan(adjustLevel(2, true, 10));
    expect(adjustLevel(2, true, 60)).toBe(2);
    expect(adjustLevel(2, false, 2)).toBeLessThan(2);
    expect([adjustLevel(1, false, 1), adjustLevel(5, true, 1)]).toEqual([1, 5]);
  });
  it('scores the test mode with a penalty', () => {
    const answers = [true, true, false].map((correct) => ({ type: 'add' as const, correct, seconds: 1 }));
    expect(summarize(answers, MATH_MODES[2])).toMatchObject({ correct: 2, total: 3, score: 1, byType: { add: { correct: 2, total: 3 } } });
    expect(summarize(answers, MATH_MODES[0]).score).toBe(2);
  });
});

describe('market game', () => {
  const play = (seed: number, quote: (fair: number, held: number) => Quote) => {
    let g = newMarketGame(seed);
    while (!isOver(g)) g = playRound(g, quote(fairValue(g), position(g)));
    return g;
  };
  it('adds up: cash plus position at the final value equals the sum of trade results', () => {
    for (let s = 1; s < 200; s++) {
      const g = play(s, (f) => ({ bid: f - 2, ask: f + 2 }));
      expect(g.log).toHaveLength(ROUNDS);
      const r = reviewMarket(g);
      expect(r.profit).toBeCloseTo(cash(g) + position(g) * finalValue(g));
      expect(r.profit).toBeCloseTo(profitAt(g, finalValue(g)));
      expect(r.profit).toBeCloseTo(r.toRandom + r.toInformed);
      expect(r.toInformed).toBeLessThanOrEqual(0); // those who know never trade at a loss
    }
  });
  it('rewards sensible quotes: wide enough beats very narrow, and centered beats lopsided', () => {
    const average = (q: (f: number) => Quote) => Array.from({ length: 3000 }, (_, s) => reviewMarket(play(s + 1, q)).profit).reduce((a, b) => a + b) / 3000;
    const narrow = average((f) => ({ bid: f - 0.5, ask: f + 0.5 }));
    const medium = average((f) => ({ bid: f - 2.5, ask: f + 2.5 }));
    const lopsided = average((f) => ({ bid: f + 1, ask: f + 6 }));
    expect(medium).toBeGreaterThan(narrow);
    expect(medium).toBeGreaterThan(lopsided);
    expect(medium).toBeGreaterThan(0);
  });
  it('explains mistakes and checks quotes', () => {
    expect(reviewMarket(play(3, () => ({ bid: 30, ask: 35 }))).notes.join()).toMatch(/did not include the fair value/);
    expect(quoteProblem({ bid: 5, ask: 5 })).toMatch(/above/);
    expect(quoteProblem({ bid: 1, ask: 30 })).toMatch(/at most/);
    expect(quoteProblem({ bid: null, ask: 3 })).toMatch(/both/);
    expect(quoteProblem({ bid: 20, ask: 22 })).toBeNull();
  });
});

describe('betting game', () => {
  const play = (seed: number, stake: (b: { p: number; odds: number }) => number) => {
    let g = newBettingGame(seed);
    while (nextBet(g)) g = placeBet(g, stake(nextBet(g)!));
    return g;
  };
  it('has both good and bad bets, with valid chances', () => {
    const bets = Array.from({ length: 50 }, (_, s) => newBettingGame(s)).flatMap((g) => g.bets);
    expect(bets.every((b) => b.p >= 0.05 && b.p <= 0.95)).toBe(true);
    const good = bets.filter((b) => edge(b) > 0).length / bets.length;
    expect(good).toBeGreaterThan(0.4);
    expect(good).toBeLessThan(0.85);
  });
  it('Kelly grows faster than double Kelly over many games, and staking everything goes broke', () => {
    const growth = (k: number) => Array.from({ length: 400 }, (_, s) => Math.log(moneyPath(play(s + 1, (b) => Math.min(0.99, k * kelly(b))).placed).at(-1)! / 100)).reduce((a, b) => a + b) / 400;
    expect(growth(1)).toBeGreaterThan(growth(2));
    expect(growth(1)).toBeGreaterThan(0);
    expect(moneyPath(play(4, () => 1).placed).at(-1)).toBe(0);
  });
  it('praises discipline and names mistakes', () => {
    expect(reviewBetting(play(1, (b) => kelly(b) / 2))).toMatchObject({ goodDecisions: BETS, notes: [expect.stringMatching(/decisions were good/)] });
    expect(reviewBetting(play(1, () => 0.9)).notes.join()).toMatch(/without an edge[\s\S]*twice Kelly/);
    expect(reviewBetting(play(1, () => 0)).notes.join()).toMatch(/passed on/);
  });
});

it('rounds have distinct questions and the right length', () => {
  for (const r of [...QUANT_ROUNDS, ...MOCKS])
    for (let s = 1; s < 20; s++) {
      const rng = seededRandom(s);
      const items = r.sections.flatMap((x) => x.build(rng));
      expect(items).toHaveLength({ probability: 10, trader: 9, 'mock-swe': 18, 'mock-quant': 16, 'mock-ai': 16 }[r.id]!);
      expect(new Set(items.map((i) => i.exercise.id)).size).toBe(items.length);
    }
});

const press = async (label: string | RegExp) => fireEvent.press(await screen.findByLabelText(label));

it('plays 20 math questions and keeps the best score', async () => {
  __setParams({ mode: 'practice' });
  await render(<MathScreen />);
  await press('Start');
  for (let i = 0; i < 20; i++) {
    await press('7');
    await press('Enter');
  }
  expect(await screen.findByText(/right of 20/)).toBeTruthy();
  await waitFor(async () => expect(await getDrills('math')).toHaveLength(1));
  expect(bestScores(await getDrills('math')).has('practice')).toBe(true);
  expect(await getActivity()).toMatchObject([{ kind: 'drill', track: 'quant' }]);
}, 40000);

it('plays a market game to the review', async () => {
  await render(<MarketScreen />);
  await press('Start');
  await press('Quote');
  expect(await screen.findByText('Enter both prices.')).toBeTruthy();
  await fireEvent.changeText(await screen.findByLabelText('Bid (you buy)'), '18');
  await fireEvent.changeText(await screen.findByLabelText('Ask (you sell)'), '24');
  for (let i = 0; i < ROUNDS; i++) await press('Quote');
  expect(await screen.findByText('What to notice')).toBeTruthy();
  await waitFor(async () => expect(await getDrills('market')).toHaveLength(1));
});

it('plays the betting game to the review', async () => {
  await render(<BettingScreen />);
  await press('Start');
  await press('+1%');
  await press('Place the bet');
  for (let i = 1; i < BETS; i++) await press('Pass on this bet');
  expect(await screen.findByText(/decisions were sound/)).toBeTruthy();
  await waitFor(async () => expect(await getDrills('betting')).toHaveLength(1));
}, 40000);

it('a mock round hides feedback until the end, and records every answer', async () => {
  __setParams({ id: 'probability' });
  await render(<RoundScreen />);
  await press('Start');
  await fireEvent.changeText(await screen.findByLabelText(/^Your answer/), '123456');
  await press('Check');
  expect(screen.queryByText('Not quite')).toBeNull();
  await press('Next question');
  await press('End the round');
  expect(await screen.findByText('0/10')).toBeTruthy();
  expect(screen.getByText('Not quite')).toBeTruthy();
  expect(screen.getAllByText('Not answered.')).toHaveLength(9);
  await waitFor(async () => expect((await getDrills('round'))[0]).toMatchObject({ correct: 0, total: 10 }));
  expect((await getSkillStats()).reduce((n, s) => n + s.answered, 0)).toBe(1);
});
