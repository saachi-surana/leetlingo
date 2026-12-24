import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Appear } from '@/components/ui/appear';
import { Button } from '@/components/ui/button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Screen } from '@/components/ui/screen';
import { SectionTitle } from '@/components/ui/section-title';
import { Radius, Spacing } from '@/constants/theme';
import { saveDrill } from '@/db/drills';
import { useTheme } from '@/hooks/use-theme';
import { bestMove, cost, HANDS, moves, newPokerGame, nextHand, playHand, potOdds, reviewPoker, value, winChance, type Hand, type Move, type Played, type PokerGame } from '@/lib/pokerGame';

const LABEL: Record<Move, string> = { call: 'Call', fold: 'Fold', bet: 'Bet', check: 'Check' };
const dollars = (n: number) => `${n < 0 ? '−' : ''}$${Math.abs(n).toFixed(2).replace(/\.00$/, '')}`;
const percent = (n: number) => `${Math.round(n * 100)}%`;
const secondsSince = (start: number) => Math.min(1800, (Date.now() - start) / 1000);
const newSeed = () => Math.floor(Math.random() * 2 ** 31);

const verdict = (p: Played) => (cost(p.hand, p.move) > 1e-9 ? `${LABEL[bestMove(p.hand)]} was better` : 'Right decision');

const habit = (h: Hand) =>
  h.kind === 'facing'
    ? `This player bets with ${h.from} or higher${h.bluffTo === 0 ? ', and never bluffs' : `, and bluffs with ${h.bluffTo === 1 ? 'a 1' : `${h.bluffTo} or lower`}`}.`
    : `This player calls a bet with ${h.from} or higher, and folds everything else.`;

export default function PokerScreen() {
  const router = useRouter();
  const theme = useTheme();
  const [game, setGame] = useState<PokerGame | null>(null);
  /** The hand just played, until the player moves on. */
  const [shown, setShown] = useState<Played | null>(null);
  const [failed, setFailed] = useState(false);
  const startedAt = useRef(0);

  const begin = () => {
    startedAt.current = Date.now();
    setShown(null);
    setFailed(false);
    setGame(newPokerGame(newSeed()));
  };

  if (!game) {
    return (
      <Screen>
        <ThemedText type="heading">Pot odds</ThemedText>
        <ThemedText type="body">
          There are ten cards, numbered 1 to 10. You and one other player get one card each, and the higher card wins the pot. You are told how the other player bets, so you can work out what each move is worth.
        </ThemedText>
        <ThemedText type="body">
          A call of $5 into a pot that then holds $20 must win at least 5/20 = 25% of the time. That is the pot odds. Compare it with your chance of winning, given that the other player bet.
        </ThemedText>
        <ThemedText type="body" themeColor="textSecondary">
          {HANDS} hands of play money. You are judged on the decisions, not on the cards.
        </ThemedText>
        <Button label="Start" onPress={begin} />
      </Screen>
    );
  }

  const hand = nextHand(game);
  if (!shown && !hand) {
    const r = reviewPoker(game);
    return (
      <Screen>
        <ThemedText type="title" accessibilityLabel={`${r.right} of ${HANDS} decisions right`}>
          {r.right}/{HANDS}
        </ThemedText>
        <ThemedText type="body">
          right decisions. Your cards made {dollars(r.result)}. Wrong decisions gave away {dollars(r.given)} on average.
        </ThemedText>
        {failed ? <ThemedText type="small" themeColor="danger">This result could not be saved.</ThemedText> : null}
        <SectionTitle>What to notice</SectionTitle>
        {r.notes.map((n) => (
          <ThemedText key={n} type="body">
            {n}
          </ThemedText>
        ))}
        <Button label="Play again" onPress={begin} />
        <Button label="Done" variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }

  const play = (move: Move) => {
    const next = playHand(game, move);
    if (next === game) return;
    setGame(next);
    const played = next.played.at(-1)!;
    setShown(played);
    AccessibilityInfo.announceForAccessibility(verdict(played));
    if (!nextHand(next)) {
      const r = reviewPoker(next);
      saveDrill({ kind: 'poker', mode: 'pot-odds', correct: r.right, total: HANDS, score: r.right, duration_sec: secondsSince(startedAt.current), detail: { seed: next.seed, moves: next.played.map((p) => p.move) } }).catch(() => setFailed(true));
    }
  };

  const h = shown?.hand ?? hand!;
  const number = shown ? game.played.length : game.played.length + 1;
  return (
    <Screen key={`${number}-${shown ? 'after' : 'before'}`}>
      <ProgressBar value={game.played.length / HANDS} label="Hands played" />
      <ThemedText type="small" themeColor="textSecondary">
        Hand {number} of {HANDS}
      </ThemedText>
      <View style={styles.cards}>
        <Card label="You" value={String(h.you)} />
        <Card label="Other" value={shown ? String(h.other) : '?'} />
        <View style={styles.flex}>
          <ThemedText type="small" themeColor="textSecondary">
            Pot
          </ThemedText>
          <ThemedText type="heading">{dollars(h.pot)}</ThemedText>
        </View>
      </View>
      <ThemedText type="body">{habit(h)}</ThemedText>
      <ThemedText type="body">{h.kind === 'facing' ? `The other player bets ${dollars(h.bet)}.` : `You act first. You can bet ${dollars(h.bet)}, or check and compare cards.`}</ThemedText>
      {!shown ? (
        <View style={styles.row}>
          {moves(h).map((m) => (
            <Button key={m} label={LABEL[m]} variant="secondary" style={styles.flex} onPress={() => play(m)} />
          ))}
        </View>
      ) : (
        <>
          <Appear style={[styles.panel, { backgroundColor: cost(h, shown.move) > 1e-9 ? theme.dangerSurface : theme.successSurface }]}>
            <ThemedText type="smallBold" themeColor={cost(h, shown.move) > 1e-9 ? 'danger' : 'success'}>
              {verdict(shown)}
            </ThemedText>
            <Explain hand={h} />
          </Appear>
          <ThemedText type="small" themeColor="textSecondary">
            This time: {shown.result === 0 ? 'nothing won or lost' : `${shown.result > 0 ? 'won' : 'lost'} ${dollars(Math.abs(shown.result))}`}.
          </ThemedText>
          <Button label={hand ? 'Next hand' : 'See the result'} onPress={() => setShown(null)} />
        </>
      )}
    </Screen>
  );
}

function Explain({ hand: h }: { hand: Hand }) {
  const [a, b] = moves(h);
  return (
    <>
      <ThemedText type="body">
        {h.kind === 'facing'
          ? `You win ${percent(winChance(h))} of the time against the cards this player bets with. The call needs ${dollars(h.bet)} ÷ ${dollars(h.pot + 2 * h.bet)} = ${percent(potOdds(h))}.`
          : h.you >= h.from
            ? 'A bet earns more when worse cards call it, and costs more when better cards do.'
            : 'Every card that calls you is higher than yours. A bet earns only when the other player folds.'}
      </ThemedText>
      <ThemedText type="small">
        Worth on average: {LABEL[a].toLowerCase()} {dollars(value(h, a))}, {LABEL[b].toLowerCase()} {dollars(value(h, b))}.
      </ThemedText>
    </>
  );
}

function Card({ label, value: text }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View accessible accessibilityLabel={`${label}: ${text === '?' ? 'hidden' : text}`} style={styles.cardBox}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: text === '?' ? theme.border : theme.pen }]}>
        <ThemedText type="subtitle" maxFontSizeMultiplier={1.3} themeColor={text === '?' ? 'textSecondary' : 'text'}>
          {text}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: Spacing.two },
  cards: { flexDirection: 'row', gap: Spacing.three },
  cardBox: { gap: Spacing.one },
  card: { width: 64, height: 84, borderWidth: 1.5, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  panel: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius },
});
