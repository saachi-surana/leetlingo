import { useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Appear } from '@/components/ui/appear';
import { Button } from '@/components/ui/button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Row } from '@/components/ui/row';
import { Screen } from '@/components/ui/screen';
import { SectionTitle } from '@/components/ui/section-title';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { getDrills, saveDrill } from '@/db/drills';
import { useLive } from '@/hooks/use-live';
import { useTheme } from '@/hooks/use-theme';
import { contains, giveRange, newEstimateGame, nextEstimate, parseAmount, points, QUESTIONS, rangeProblem, reviewEstimates, showNumber, type EstimateGame } from '@/lib/estimateGame';
import { feel } from '@/lib/haptics';

const secondsSince = (start: number) => Math.min(1800, (Date.now() - start) / 1000);
const newSeed = () => Math.floor(Math.random() * 2 ** 31);
const loadGames = () => getDrills('estimate');

export default function EstimateScreen() {
  const router = useRouter();
  const theme = useTheme();
  const past = useLive(loadGames);
  const [game, setGame] = useState<EstimateGame | null>(null);
  /** Whether the answer to the last range is on screen. */
  const [shown, setShown] = useState(false);
  const [low, setLow] = useState('');
  const [high, setHigh] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const startedAt = useRef(0);
  const highField = useRef<ComponentRef<typeof TextInput>>(null);

  const clear = () => {
    setLow('');
    setHigh('');
    setError(null);
    setShown(false);
  };
  const begin = () => {
    startedAt.current = Date.now();
    clear();
    setFailed(false);
    setGame(newEstimateGame(newSeed()));
  };

  if (!game) {
    const total = past.data?.reduce((n, d) => n + d.total, 0) ?? 0;
    const hits = past.data?.reduce((n, d) => n + d.correct, 0) ?? 0;
    return (
      <Screen>
        <ThemedText type="heading">How sure are you?</ThemedText>
        <ThemedText type="body">
          {QUESTIONS} numbers that you can estimate but not look up. For each one, give a low and a high end, so that you are 80% sure the answer is between them.
        </ThemedText>
        <ThemedText type="body">
          A narrow range earns more points. A miss costs points for how far off it was. So the best plan is honest: about 8 of 10 ranges should hold the answer.
        </ThemedText>
        <ThemedText type="body" themeColor="textSecondary">
          Work it out in your head. Trading interviews often ask for a range, and then for how sure you are.
        </ThemedText>
        {total > 0 ? (
          <ThemedText type="smallBold">
            All your games: {hits} of {total} ranges held the answer, {Math.round((100 * hits) / total)}%.
          </ThemedText>
        ) : null}
        <Button label="Start" onPress={begin} />
      </Screen>
    );
  }

  const item = shown ? game.items[game.given.length - 1] : nextEstimate(game);
  if (!item) {
    const r = reviewEstimates(game);
    return (
      <Screen>
        <ThemedText type="title" accessibilityLabel={`${r.hits} of ${QUESTIONS} ranges held the answer`}>
          {r.hits}/{QUESTIONS}
        </ThemedText>
        <ThemedText type="body">ranges held the answer. {r.score} of 100 points.</ThemedText>
        {failed ? <ThemedText type="small" themeColor="danger">This result could not be saved.</ThemedText> : null}
        <SectionTitle>What to notice</SectionTitle>
        {r.notes.map((n) => (
          <ThemedText key={n} type="body">
            {n}
          </ThemedText>
        ))}
        <SectionTitle>One by one</SectionTitle>
        {game.items.map((e, i) => (
          <Row
            key={e.id}
            title={e.ask}
            subtitle={`${contains(e, game.given[i]) ? '✓' : '✕'} ${showNumber(e.value)}. You said ${showNumber(game.given[i].low)} to ${showNumber(game.given[i].high)}.`}
          />
        ))}
        <Button label="Play again" onPress={begin} />
        <Button label="Done" variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }

  const submit = () => {
    const range = { low: parseAmount(low), high: parseAmount(high) };
    const problem = rangeProblem(range.low, range.high);
    setError(problem);
    if (problem || shown) return;
    const next = giveRange(game, { low: range.low!, high: range.high! });
    const hit = contains(item, next.given.at(-1)!);
    setGame(next);
    setShown(true);
    feel(hit ? 'right' : 'wrong');
    AccessibilityInfo.announceForAccessibility(`${hit ? 'Inside your range' : 'Outside your range'}. ${showNumber(item.value)}`);
    if (!nextEstimate(next)) {
      const r = reviewEstimates(next);
      saveDrill({ kind: 'estimate', mode: 'ranges', correct: r.hits, total: QUESTIONS, score: r.score, duration_sec: secondsSince(startedAt.current), detail: { seed: next.seed, given: next.given } }).catch(() => setFailed(true));
    }
  };

  const number = shown ? game.given.length : game.given.length + 1;
  const range = shown ? game.given[game.given.length - 1] : null;
  const hit = range !== null && contains(item, range);
  return (
    <Screen key={`${number}-${shown ? 'after' : 'before'}`}>
      <ProgressBar value={game.given.length / QUESTIONS} label="Questions done" />
      <ThemedText type="small" themeColor="textSecondary">
        Question {number} of {QUESTIONS}
      </ThemedText>
      <ThemedText type="heading" accessibilityRole="header">
        {item.ask}
      </ThemedText>
      {range === null ? (
        <>
          <ThemedText type="body">I am 80% sure that it is between:</ThemedText>
          <View style={styles.row}>
            {(
              [
                ['Low end', low, setLow],
                ['High end', high, setHigh],
              ] as const
            ).map(([label, value, set], i) => (
              <View key={label} style={styles.flex}>
                <ThemedText type="small">{label}</ThemedText>
                <TextInput
                  ref={i === 1 ? highField : undefined}
                  value={value}
                  onChangeText={set}
                  onSubmitEditing={() => (i === 0 ? highField.current?.focus() : submit())}
                  submitBehavior={i === 0 ? 'submit' : 'blurAndSubmit'}
                  keyboardType="numbers-and-punctuation"
                  returnKeyType={i === 0 ? 'next' : 'done'}
                  autoCorrect={false}
                  autoCapitalize="none"
                  accessibilityLabel={label}
                  style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.backgroundElement }]}
                />
              </View>
            ))}
          </View>
          <ThemedText type="small" themeColor={error ? 'danger' : 'textSecondary'} accessibilityLiveRegion="polite">
            {error ?? 'You can write 30k or 1.5m.'}
          </ThemedText>
          <Button key={String(error)} label="Check" onPress={submit} />
        </>
      ) : (
        <>
          <Appear style={[styles.panel, { backgroundColor: hit ? theme.successSurface : theme.dangerSurface }]}>
            <ThemedText type="smallBold" themeColor={hit ? 'success' : 'danger'}>
              {hit ? 'Inside your range' : 'Outside your range'}
            </ThemedText>
            <ThemedText type="heading">{showNumber(item.value)}</ThemedText>
            <ThemedText type="body">{item.how}</ThemedText>
          </Appear>
          <ThemedText type="small" themeColor="textSecondary">
            You said {showNumber(range.low)} to {showNumber(range.high)}: {points(item, range)} of 100 points.
          </ThemedText>
          <Button label={nextEstimate(game) ? 'Next' : 'See the result'} onPress={clear} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.three },
  flex: { flex: 1, gap: 2 },
  input: { minHeight: MinTouch + 4, borderWidth: 1, borderRadius: Radius, paddingHorizontal: Spacing.three, fontSize: 20 },
  panel: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius },
});
