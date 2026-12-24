import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { MinTouch, Spacing } from '@/constants/theme';
import { saveDrill } from '@/db/drills';
import { useTheme } from '@/hooks/use-theme';
import { parseNumber } from '@/lib/grading';
import { cash, DICE, fairValue, finalValue, INFORMED, isOver, newMarketGame, playRound, position, profitAt, quoteProblem, reviewMarket, ROUNDS, shownDice, type MarketGame } from '@/lib/marketGame';

const round2 = (n: number) => Math.round(n * 100) / 100;
const held = (n: number) => (n === 0 ? 'flat' : n > 0 ? `long ${n}` : `short ${-n}`);
const newSeed = () => Math.floor(Math.random() * 2 ** 31);

export default function MarketScreen() {
  const router = useRouter();
  const [started, setStarted] = useState(false);
  const [game, setGame] = useState<MarketGame>(() => newMarketGame(newSeed()));
  const [bid, setBid] = useState('');
  const [ask, setAsk] = useState('');
  const [error, setError] = useState<string | null>(null);
  const startedAt = useRef(0);

  const begin = () => {
    startedAt.current = Date.now();
    setGame(newMarketGame(newSeed()));
    setBid('');
    setAsk('');
    setError(null);
    setStarted(true);
  };

  if (!started) {
    return (
      <Screen>
        <ThemedText type="heading">Make a market</ThemedText>
        <ThemedText type="body">
          {DICE} dice have been rolled out of sight. You quote on their sum: a bid, at which you buy, and an ask, at which you sell.
        </ThemedText>
        <ThemedText type="body">
          Each round one visitor may trade 1 to 3 units with you. About {Math.round(INFORMED * 100)}% of visitors know the final sum. After each round, one die is shown.
        </ThemedText>
        <ThemedText type="body" themeColor="textSecondary">
          At the end, everything is settled at the true sum. An unknown die is worth 3.5 on average.
        </ThemedText>
        <Button label="Start" onPress={begin} />
      </Screen>
    );
  }

  const submit = () => {
    const quote = { bid: parseNumber(bid), ask: parseNumber(ask) };
    const problem = quoteProblem(quote);
    setError(problem);
    if (problem) return;
    const next = playRound(game, { bid: quote.bid!, ask: quote.ask! });
    setGame(next);
    if (isOver(next)) {
      const r = reviewMarket(next);
      saveDrill({ kind: 'market', mode: 'dice', correct: r.profit > 0 ? 1 : 0, total: 1, score: round2(r.profit), duration_sec: Math.min(1800, (Date.now() - startedAt.current) / 1000), detail: next }).catch(() => setError('This result could not be saved.'));
    }
  };

  if (isOver(game)) return <Review game={game} error={error} onAgain={begin} onDone={() => router.back()} />;

  const last = game.log.at(-1);
  const shown = shownDice(game);
  return (
    <Screen>
      <ThemedText type="small" themeColor="textSecondary">
        Round {game.log.length + 1} of {ROUNDS}
      </ThemedText>
      <View style={styles.dice} accessible accessibilityLabel={shown.length ? `Dice shown: ${shown.join(', ')}. ${DICE - shown.length} hidden.` : `${DICE} dice hidden`}>
        {game.dice.map((d, i) => (
          <Die key={i} value={i < shown.length ? d : null} />
        ))}
      </View>
      <View style={styles.row}>
        <Fact label="Position" value={held(position(game))} />
        <Fact label="Cash" value={String(round2(cash(game)))} />
        <Fact label="Worth now" value={String(round2(profitAt(game, fairValue(game))))} />
      </View>
      {last ? (
        <ThemedText type="smallBold" accessibilityLiveRegion="polite">
          {last.trade
            ? `A visitor ${last.trade.side === 'buy' ? 'bought' : 'sold you'} ${last.trade.size} at ${last.trade.price}.`
            : `At ${last.quote.bid} at ${last.quote.ask}, the last visitor walked away.`}
        </ThemedText>
      ) : null}
      <View style={styles.row}>
        <Price label="Bid (you buy)" value={bid} onChange={setBid} />
        <Price label="Ask (you sell)" value={ask} onChange={setAsk} />
      </View>
      {error ? (
        <ThemedText type="small" themeColor="danger" accessibilityLiveRegion="polite">
          {error}
        </ThemedText>
      ) : null}
      <Button key={`${game.log.length} ${error}`} label="Quote" onPress={submit} />
    </Screen>
  );
}

function Review({ game, error, onAgain, onDone }: { game: MarketGame; error: string | null; onAgain: () => void; onDone: () => void }) {
  const theme = useTheme();
  const r = reviewMarket(game);
  return (
    <Screen>
      <ThemedText type="title" accessibilityLabel={`Profit ${round2(r.profit)}`}>
        {r.profit > 0 ? '+' : ''}
        {round2(r.profit)}
      </ThemedText>
      <ThemedText type="body">
        The dice were {game.dice.join(', ')}: a sum of {finalValue(game)}.
      </ThemedText>
      {error ? <ThemedText type="small" themeColor="danger">{error}</ThemedText> : null}
      <View style={styles.row}>
        <Fact label="From others" value={String(round2(r.toRandom))} />
        <Fact label="From those who knew" value={String(round2(r.toInformed))} />
        <Fact label="Largest position" value={String(r.maxPosition)} />
      </View>
      <ThemedText type="heading" accessibilityRole="header">
        Round by round
      </ThemedText>
      {game.log.map((l, i) => (
        <View key={i} style={[styles.logRow, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">
            {l.quote.bid} at {l.quote.ask}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Fair value {l.fair}.{' '}
            {l.trade ? `${l.trade.informed ? 'Someone who knew' : 'A random visitor'} ${l.trade.side === 'buy' ? 'bought' : 'sold'} ${l.trade.size}.` : 'No trade.'}
          </ThemedText>
        </View>
      ))}
      <ThemedText type="heading" accessibilityRole="header">
        What to notice
      </ThemedText>
      {r.notes.map((n) => (
        <ThemedText key={n} type="body">
          • {n}
        </ThemedText>
      ))}
      <Button label="Play again" onPress={onAgain} />
      <Button label="Done" variant="secondary" onPress={onDone} />
    </Screen>
  );
}

function Die({ value }: { value: number | null }) {
  const theme = useTheme();
  return (
    <View style={[styles.die, { borderColor: value ? theme.accent : theme.border, backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="heading" maxFontSizeMultiplier={1.3} themeColor={value ? 'text' : 'textSecondary'}>
        {value ?? '?'}
      </ThemedText>
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.flex} accessible accessibilityLabel={`${label}: ${value}`}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="smallBold">{value}</ThemedText>
    </View>
  );
}

function Price({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const theme = useTheme();
  return (
    <View style={styles.flex}>
      <ThemedText type="small">{label}</ThemedText>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType="decimal-pad"
        accessibilityLabel={label}
        style={[styles.input, { color: theme.text, borderColor: theme.border }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  row: { flexDirection: 'row', gap: Spacing.three },
  dice: { flexDirection: 'row', gap: Spacing.two },
  die: { flex: 1, maxWidth: 56, aspectRatio: 1, borderWidth: 2, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: MinTouch + 4, borderWidth: 1, borderRadius: 12, paddingHorizontal: Spacing.three, fontSize: 20 },
  logRow: { padding: Spacing.three, borderRadius: 12 },
});
