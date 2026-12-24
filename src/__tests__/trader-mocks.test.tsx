// Every number in the trader mocks, recomputed by enumeration or by working
// back from the end, and the poker-style game checked against simulation.

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import PokerScreen from '@/app/quant/poker';
import TraderScreen from '@/app/quant/trader';
import { getDrills } from '@/db/drills';
import { resetDbForTests } from '@/db/schema';
import { bestMove, cost, HANDS, moves, newPokerGame, nextHand, playHand, possible, potOdds, reviewPoker, value, winChance, type Hand } from '@/lib/pokerGame';
import { seededRandom } from '@/lib/shuffle';
import { TRADER_MOCKS } from '@/lib/traderMocks';

const { __setParams } = jest.requireMock('expo-router');
beforeEach(() => resetDbForTests());

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const mean = (xs: number[]) => xs.reduce((n, x) => n + x, 0) / xs.length;
const weighted = (xs: number[], w: (x: number) => number) => xs.reduce((n, x) => n + x * w(x), 0) / xs.reduce((n, x) => n + w(x), 0);

function threeDice() {
  const pairs = range(1, 6).flatMap((a) => range(1, 6).map((b) => [a, b]));
  const six = 5 + mean(pairs.filter((p) => p.includes(6)).map(([a, b]) => a + b));
  const second = 5 + mean(pairs.map(([a, b]) => a + b));
  return [mean(pairs.flatMap(([a, b]) => range(1, 6).map((c) => a + b + c))), second, best([12.6 - second, second - 13.1, 0]), six, best([-six, -13.9, 13.4 - 2 * six]), 12.6 - 13.9];
}
const best = (values: number[]) => values.indexOf(Math.max(...values));

function whichCoin() {
  const post = (h: number, t: number) => (0.75 ** h * 0.25 ** t) / (0.75 ** h * 0.25 ** t + 0.5 ** (h + t));
  const one = 100 * post(1, 0);
  const two = 100 * post(1, 1);
  return [50, one, best([0, 52 - one, one - 55]), two, best([47, two, 2 * two - 47]), 100 * (post(1, 1) * 0.75 + (1 - post(1, 1)) * 0.5)];
}

function redDeck() {
  const stop = (r: number, b: number): number => (r === 0 ? 0 : Math.max(0, (r / (r + b)) * (1 + stop(r - 1, b)) + (b ? (b / (r + b)) * (-1 + stop(r, b - 1)) : 0)));
  const growth = (f: number) => 0.6 * Math.log(1 + (f * 4.5) / 5.5) + 0.4 * Math.log(1 - f);
  const grid = range(0, 9999).map((i) => i / 10000);
  const kelly = grid.reduce((a, f) => (growth(f) > growth(a) ? f : a), 0);
  return [(10 * 3) / 6, (10 * 3) / 5, 100 * kelly, (10 * 3) / 4, 2, stop(3, 1)];
}

function someoneKnows() {
  const n = range(1, 10);
  const buys = (ask: number) => (x: number) => 0.5 * 0.5 + 0.5 * (x > ask ? 1 : 0);
  const first = buys(6.5);
  const both = (x: number) => first(x) * buys(7.8)(x);
  const informed = mean(n.map((x) => (x > 6.5 ? 0.5 : 0))) / mean(n.map(first));
  const fair = weighted(n, first);
  const quotes = [[4.5, 6.5], [5.8, 7.8], [6.9, 8.9]];
  return [mean(n), 100 * informed, fair, best(quotes.map(([b, a]) => -Math.abs((a + b) / 2 - fair))), weighted(n, both), 6.5 + 7.8 - 2 * weighted(n, both)];
}

function sealedBox() {
  const boxes = (low: number) => range(0, 199_999).map((i) => low + ((i + 0.5) * (100 - low)) / 200_000);
  const all = boxes(0);
  const high = boxes(40);
  const profit = (list: number[], b: number) => mean(list.map((x) => (x <= b ? 1.5 * x - b : 0)));
  return [mean(all), mean(all.filter((x) => x <= 60)), profit(all, 60), best([50, 75, 0, 67].map((b) => profit(all, b))), profit(high, 60), best([60, 80, 100, 50].map((b) => profit(high, b)))];
}

function rollAgain() {
  const faces = range(1, 6);
  const rolls = (n: number): number => (n === 0 ? 0 : mean(faces.map((x) => Math.max(x, rolls(n - 1)))));
  let paid = 0; // the value of a game where each roll costs 1, improved until it stands still
  for (let i = 0; i < 1000; i++) paid = -1 + mean(faces.map((x) => Math.max(x, paid)));
  return [rolls(1), rolls(2), rolls(3), best([4, rolls(2), -1]), best([rolls(1), -1, 4]), paid];
}

function twoPlaces() {
  const trade = (buy: number, sell: number) => sell - buy - 0.2;
  const sure = trade(50.4, 50.9);
  const northFirst = 0.8 * sure + 0.2 * trade(50.4, 50.0);
  const southFirst = 0.8 * sure;
  return [best([trade(50.4, 50.3), trade(50.7, 50.0), 0]), sure, northFirst, best([southFirst, northFirst, northFirst - 0.01]), southFirst, 0.4 * (0.75 * sure + 0.25 * trade(50.7, 50.9))];
}

const computed: Record<string, () => number[]> = { 'three-dice': threeDice, 'which-coin': whichCoin, 'red-deck': redDeck, 'someone-knows': someoneKnows, 'sealed-box': sealedBox, 'roll-again': rollAgain, 'two-places': twoPlaces };

it.each(TRADER_MOCKS.map((m) => [m.id, m] as const))('%s: every answer agrees with an independent computation', (id, mock) => {
  const values = computed[id]();
  expect(values).toHaveLength(mock.steps.length);
  mock.steps.forEach((s, i) => {
    if (s.kind === 'choice') expect([i, s.answer]).toEqual([i, values[i]]);
    else expect(Math.abs(s.answer - values[i])).toBeLessThanOrEqual(Math.max(1e-9, s.tolerance / 2));
  });
});

describe('the poker-style game', () => {
  const games = range(1, 300).map(newPokerGame);
  it('deals legal hands with something to decide', () => {
    for (const h of games.flatMap((g) => g.hands)) {
      expect(h.you).not.toBe(h.other);
      expect(possible(h)).toContain(h.other);
      expect(Math.abs(value(h, moves(h)[0]) - value(h, moves(h)[1]))).toBeGreaterThanOrEqual(0.4);
    }
    const best = games.flatMap((g) => g.hands).map(bestMove);
    for (const m of ['call', 'fold', 'bet', 'check'] as const) expect(best.filter((x) => x === m).length / best.length).toBeGreaterThan(0.1);
  });
  it('calls exactly when the chance to win beats the pot odds', () => {
    for (const h of games.flatMap((g) => g.hands)) if (h.kind === 'facing') expect(bestMove(h) === 'call').toBe(winChance(h) > potOdds(h));
  });
  it('gives each move the value that simulation gives', () => {
    const rng = seededRandom(5);
    const samples: Hand[] = [games[0].hands[0], games[1].hands[1], games[2].hands[3], games[3].hands[4]];
    for (const h of samples)
      for (const move of moves(h)) {
        const n = 60_000;
        let total = 0;
        for (let i = 0; i < n; i++) {
          const cards = possible(h);
          const dealt = { ...h, other: cards[Math.floor(rng() * cards.length)] };
          total += playHand({ seed: 0, hands: [dealt], played: [] }, move).played[0].result;
        }
        expect(Math.abs(total / n - value(h, move))).toBeLessThan((4 * (h.pot + h.bet)) / Math.sqrt(n));
      }
  });
  it('best play costs nothing, the opposite costs something', () => {
    let good = newPokerGame(9);
    let bad = newPokerGame(9);
    for (let h = nextHand(good); h; h = nextHand(good)) good = playHand(good, bestMove(h));
    for (let h = nextHand(bad); h; h = nextHand(bad)) bad = playHand(bad, moves(h).find((m) => m !== bestMove(h))!);
    expect(reviewPoker(good)).toMatchObject({ right: HANDS, given: 0 });
    expect(reviewPoker(bad).right).toBe(0);
    expect(cost(bad.played[0].hand, bad.played[0].move)).toBeGreaterThan(0.39);
  });
  it('plays through to a saved result', async () => {
    await render(<PokerScreen />);
    await fireEvent.press(await screen.findByLabelText('Start'));
    for (let i = 0; i < HANDS; i++) {
      await fireEvent.press(await screen.findByLabelText(/^(Fold|Check)$/));
      await fireEvent.press(await screen.findByLabelText(/^(Next hand|See the result)$/));
    }
    expect(await screen.findByText('What to notice')).toBeTruthy();
    await waitFor(async () => expect(await getDrills('poker')).toHaveLength(1));
  });
});

it('a trader mock plays through, marks each step and saves the score once', async () => {
  __setParams({ id: 'which-coin' });
  const mock = TRADER_MOCKS.find((m) => m.id === 'which-coin')!;
  await render(<TraderScreen />);
  await fireEvent.press(await screen.findByLabelText('Start'));
  for (const [i, s] of mock.steps.entries()) {
    if (s.kind === 'choice') await fireEvent.press(await screen.findByLabelText(s.options[s.answer]));
    else {
      await fireEvent.changeText(await screen.findByLabelText(/^Your answer/), i === 0 ? '49' : String(s.answer));
      await fireEvent.press(await screen.findByLabelText('Check'));
    }
    expect(await screen.findByText(i === 0 ? 'Not quite' : 'Correct')).toBeTruthy();
    const next = await screen.findByLabelText(/^(Next|Finish)$/);
    await act(async () => {
      fireEvent.press(next);
      fireEvent.press(next);
    });
  }
  expect(await screen.findByText('5/6')).toBeTruthy();
  await waitFor(async () => expect(await getDrills('trader')).toHaveLength(1));
});
