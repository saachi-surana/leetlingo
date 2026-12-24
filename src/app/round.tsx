import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ExerciseStep, Feedback } from '@/components/exercise/exercise-step';
import { InlineText } from '@/components/rich-text';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Screen } from '@/components/ui/screen';
import { Message } from '@/components/ui/state';
import { Spacing } from '@/constants/theme';
import { saveDrill } from '@/db/drills';
import { formatClock } from '@/hooks/use-countdown';
import { grade, type Response } from '@/lib/grading';
import { recordExerciseAnswer } from '@/lib/lessonProgress';
import type { ExerciseResult } from '@/lib/lessonSession';
import { QUANT_ROUNDS, type RoundItem, type RoundSpec } from '@/lib/rounds';
import { seededRandom } from '@/lib/shuffle';

export default function RoundScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const spec = QUANT_ROUNDS.find((r) => r.id === id);
  if (!spec) return <Screen><Message title="Round not found" action="Go back" onAction={() => router.back()} /></Screen>;
  return <Round spec={spec} />;
}

type Running = { seed: number; items: RoundItem[]; startedAt: number };

function Round({ spec }: { spec: RoundSpec }) {
  const router = useRouter();
  const [run, setRun] = useState<Running | null>(null);
  const [now, setNow] = useState(0);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<Record<string, ExerciseResult>>({});
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  const stepStarted = useRef(0);

  const begin = () => {
    const seed = Math.floor(Math.random() * 2 ** 31);
    const t = Date.now();
    stepStarted.current = t;
    setNow(t);
    setResults({});
    setIndex(0);
    setDone(false);
    setRun({ seed, items: spec.build(seededRandom(seed)), startedAt: t });
  };

  const finish = () => {
    if (!run || done) return;
    setDone(true);
    const correct = run.items.filter((i) => results[i.exercise.id]?.correct).length;
    const total = run.items.length;
    saveDrill({
      kind: 'round',
      mode: spec.id,
      correct,
      total,
      score: Math.round((100 * correct) / total),
      duration_sec: Math.min(spec.minutes * 60, (Date.now() - run.startedAt) / 1000),
      detail: run.items.map((i) => ({ id: i.exercise.id, correct: results[i.exercise.id]?.correct ?? false })),
    }).catch(() => setFailed(true));
  };
  const onTimeUp = useRef<() => void>(() => {});
  useEffect(() => {
    onTimeUp.current = finish;
  });
  const endsAt = run ? run.startedAt + spec.minutes * 60_000 : null;
  useEffect(() => {
    if (!endsAt || done) return;
    const i = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= endsAt) onTimeUp.current();
    }, 1000);
    return () => clearInterval(i);
  }, [endsAt, done]);

  if (!run || !endsAt) {
    return (
      <Screen>
        <Stack.Screen options={{ title: spec.title }} />
        <ThemedText type="heading">{spec.title}</ThemedText>
        <ThemedText type="body">
          {spec.blurb}. {spec.minutes} minutes.
        </ThemedText>
        <ThemedText type="body" themeColor="textSecondary">
          Like the real thing: no hints, and no right or wrong until the end. Talk through your reasoning aloud.
        </ThemedText>
        <Button label="Start" onPress={begin} />
      </Screen>
    );
  }

  if (done) {
    const correct = run.items.filter((i) => results[i.exercise.id]?.correct).length;
    return (
      <Screen>
        <Stack.Screen options={{ title: spec.title }} />
        <ThemedText type="title" accessibilityLabel={`${correct} of ${run.items.length} right`}>
          {correct}/{run.items.length}
        </ThemedText>
        <ThemedText type="body" themeColor="textSecondary">
          Everything you missed comes back for review in 3 days.
        </ThemedText>
        {failed ? <ThemedText type="small" themeColor="danger">Some of this round could not be saved.</ThemedText> : null}
        {run.items.map(({ exercise }, i) => (
          <View key={exercise.id} style={styles.review}>
            <InlineText type="smallBold" text={`${i + 1}. ${exercise.prompt}`} />
            {results[exercise.id] ? (
              <>
                {results[exercise.id].response.kind === 'number' ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    You answered {(results[exercise.id].response as { text: string }).text}
                  </ThemedText>
                ) : null}
                <Feedback exercise={exercise} result={results[exercise.id]} silent />
              </>
            ) : (
              <ThemedText type="small" themeColor="danger">
                Not reached in time.
              </ThemedText>
            )}
          </View>
        ))}
        <Button label="New round" onPress={begin} />
        <Button label="Done" variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }

  const { lesson, exercise } = run.items[index];
  const left = Math.max(0, Math.round((endsAt - now) / 1000));
  const onAnswer = (response: Response) => {
    if (results[exercise.id]) return;
    const correct = grade(exercise, response);
    setResults({ ...results, [exercise.id]: { response, correct } });
    recordExerciseAnswer(lesson, exercise, correct, { seconds: Math.min(600, (Date.now() - stepStarted.current) / 1000) }).catch(() => setFailed(true));
  };
  const onNext = () => {
    stepStarted.current = Date.now();
    if (index + 1 === run.items.length) finish();
    else setIndex(index + 1);
  };
  return (
    <Screen key={exercise.id}>
      <Stack.Screen options={{ title: spec.title }} />
      <ProgressBar value={index / run.items.length} label="Round progress" />
      <View style={styles.head}>
        <ThemedText type="small" themeColor="textSecondary">
          Question {index + 1} of {run.items.length}
        </ThemedText>
        <ThemedText type="smallBold" themeColor={left < 60 ? 'danger' : 'textSecondary'} style={styles.clock}>
          {formatClock(left)}
        </ThemedText>
      </View>
      <ExerciseStep exercise={exercise} seed={run.seed} result={results[exercise.id]} onAnswer={onAnswer} onNext={onNext} hideFeedback nextLabel={index + 1 === run.items.length ? 'Finish' : 'Next question'} />
      <Button label="End the round" variant="plain" onPress={finish} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between' },
  clock: { fontVariant: ['tabular-nums'] },
  review: { gap: Spacing.two, marginTop: Spacing.two },
});
