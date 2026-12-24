import Slider from '@react-native-community/slider';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';
import { saveDrill } from '@/db/drills';
import { useTheme } from '@/hooks/use-theme';
import { BETS, edge, kelly, money, newBettingGame, nextBet, placeBet, reviewBetting, START_MONEY, type BettingGame } from '@/lib/bettingGame';

const dollars = (n: number) => `$${n.toFixed(2)}`;
const percent = (n: number) => `${Math.round(n * 1000) / 10}%`;
const newSeed = () => Math.floor(Math.random() * 2 ** 31);

export default function BettingScreen() {
  const router = useRouter();
  const theme = useTheme();
  const [game, setGame] = useState<BettingGame | null>(null);
  const [stake, setStake] = useState(0);
  const [failed, setFailed] = useState(false);
  const startedAt = useRef(0);

  const begin = () => {
    startedAt.current = Date.now();
    setStake(0);
    setFailed(false);
    setGame(newBettingGame(newSeed()));
  };

  if (!game) {
    return (
      <Screen>
        <ThemedText type="heading">Size your bets</ThemedText>
        <ThemedText type="body">
          You start with {dollars(START_MONEY)} of play money and see {BETS} bets, one at a time. Each shows its true chance of winning and what it pays. You decide how much of your money to stake, from nothing to all of it.
        </ThemedText>
        <ThemedText type="body" themeColor="textSecondary">
          Some bets are bad. At the end you see how the same results would have gone with the Kelly stake.
        </ThemedText>
        <Button label="Start" onPress={begin} />
      </Screen>
    );
  }

  const bet = nextBet(game);
  const current = money(game);

  if (!bet) {
    const r = reviewBetting(game);
    return (
      <Screen>
        <ThemedText type="title" accessibilityLabel={`You finished with ${dollars(r.final)}`}>
          {dollars(r.final)}
        </ThemedText>
        <ThemedText type="body" themeColor="textSecondary">
          Same results with Kelly stakes: {dollars(r.kelly)}. With half Kelly: {dollars(r.halfKelly)}.
        </ThemedText>
        <ThemedText type="smallBold">
          {r.goodDecisions} of {BETS} decisions were sound.
        </ThemedText>
        {failed ? <ThemedText type="small" themeColor="danger">This result could not be saved.</ThemedText> : null}
        <ThemedText type="heading" accessibilityRole="header">
          What to notice
        </ThemedText>
        {r.notes.map((n) => (
          <ThemedText key={n} type="body">
            • {n}
          </ThemedText>
        ))}
        <ThemedText type="heading" accessibilityRole="header">
          Every bet
        </ThemedText>
        {game.placed.map((b, i) => (
          <View key={i} style={[styles.logRow, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="smallBold">
              {percent(b.p)} at {b.odds} to 1: {b.won ? 'won' : 'lost'}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Edge {percent(edge(b))}. You staked {percent(b.fraction)}; Kelly says {percent(kelly(b))}.
            </ThemedText>
          </View>
        ))}
        <Button label="Play again" onPress={begin} />
        <Button label="Done" variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }

  const place = () => {
    const next = placeBet(game, stake);
    setGame(next);
    setStake(0);
    if (!nextBet(next)) {
      const r = reviewBetting(next);
      saveDrill({ kind: 'betting', mode: 'twenty', correct: r.goodDecisions, total: BETS, score: Math.round(r.final * 100) / 100, duration_sec: Math.min(1800, (Date.now() - startedAt.current) / 1000), detail: { seed: next.seed, stakes: next.placed.map((b) => b.fraction) } }).catch(() => setFailed(true));
    }
  };

  const last = game.placed.at(-1);
  return (
    <Screen>
      <ProgressBar value={game.placed.length / BETS} label="Bets placed" />
      <ThemedText type="small" themeColor="textSecondary">
        Bet {game.placed.length + 1} of {BETS}
      </ThemedText>
      <ThemedText type="subtitle">{dollars(current)}</ThemedText>
      {last ? (
        <ThemedText type="small" themeColor={last.fraction === 0 ? 'textSecondary' : last.won ? 'success' : 'danger'} accessibilityLiveRegion="polite">
          The last bet {last.won ? 'won' : 'lost'}{last.fraction === 0 ? ', and you had nothing on it' : ''}.
        </ThemedText>
      ) : null}
      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="heading">Wins {percent(bet.p)} of the time</ThemedText>
        <ThemedText type="body">
          Pays {bet.odds} to 1: a $10 stake wins {dollars(10 * bet.odds)}, or loses the $10.
        </ThemedText>
      </View>
      <ThemedText type="smallBold" accessibilityLiveRegion="polite">
        Stake {percent(stake)}: {dollars(stake * current)}
      </ThemedText>
      <Slider
        style={styles.slider}
        value={stake}
        minimumValue={0}
        maximumValue={1}
        step={0.01}
        onValueChange={(v) => setStake(Math.round(v * 100) / 100)}
        accessibilityLabel="Share of your money to stake"
        minimumTrackTintColor={theme.accent}
        maximumTrackTintColor={theme.border}
        thumbTintColor={theme.accent}
      />
      <View style={styles.row}>
        <Button label="−1%" variant="secondary" repeat style={styles.flex} onPress={() => setStake((s) => Math.max(0, Math.round(s * 100 - 1) / 100))} />
        <Button label="+1%" variant="secondary" repeat style={styles.flex} onPress={() => setStake((s) => Math.min(1, Math.round(s * 100 + 1) / 100))} />
      </View>
      <Button key={game.placed.length} label={stake === 0 ? 'Pass on this bet' : 'Place the bet'} onPress={place} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: Spacing.two },
  card: { padding: Spacing.three, borderRadius: 12, gap: Spacing.two },
  slider: { width: '100%', height: 44 },
  logRow: { padding: Spacing.three, borderRadius: 12 },
});
