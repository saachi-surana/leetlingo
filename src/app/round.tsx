import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ExerciseStep, Feedback } from '@/components/exercise/exercise-step';
import { InlineText } from '@/components/rich-text';
import { ThemedText } from '@/components/themed-text';
import { SectionTitle } from '@/components/ui/section-title';
import { Button } from '@/components/ui/button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Screen } from '@/components/ui/screen';
import { Message } from '@/components/ui/state';
import { Spacing } from '@/constants/theme';
import { saveDrill } from '@/db/drills';
import { useConfirmLeave } from '@/hooks/use-confirm-leave';
import { formatClock } from '@/hooks/use-countdown';
import { grade, type Response } from '@/lib/grading';
import { recordExerciseAnswer } from '@/lib/lessonProgress';
import type { ExerciseResult } from '@/lib/lessonSession';
import { getRound, MOCKS, roundMinutes, type RoundItem, type RoundSpec } from '@/lib/rounds';
import { seededRandom } from '@/lib/shuffle';

export default function RoundScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const spec = getRound(id);
  if (!spec) return <Screen><Message title="Round not found" action="Go back" onAction={() => router.back()} /></Screen>;
  return <Round key={id} spec={spec} />;
}

type Results = Record<string, ExerciseResult>;
type Run = {
  seed: number;
  /** Questions per section. */
  items: RoundItem[][];
  startedAt: number;
  section: number;
  /** Null between sections, while the next one waits to be started. */
  endsAt: number | null;
};
const correctIn = (items: RoundItem[], results: Results) => items.filter((i) => results[i.exercise.id]?.correct).length;

function Round({ spec }: { spec: RoundSpec }) {
  const router = useRouter();
  const [run, setRun] = useState<Run | null>(null);
  const [now, setNow] = useState(0);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<Results>({});
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  const stepStarted = useRef(0);
  /** What is answered and saved so far. Read by handlers, so a double tap counts once. */
  const answered = useRef<Results>({});
  const ended = useRef(false);
  useConfirmLeave(run !== null && !done, {
    title: 'Leave this round?',
    message: 'It will not be scored. The clock keeps running while you decide.',
    action: 'Leave',
    cancel: 'Keep going',
  });
  const several = spec.sections.length > 1;

  const startSection = (r: Run) => {
    const t = Date.now();
    stepStarted.current = t;
    setNow(t);
    setIndex(0);
    setRun({ ...r, endsAt: t + spec.sections[r.section].minutes * 60_000 });
  };
  const begin = () => {
    const seed = Math.floor(Math.random() * 2 ** 31);
    const rng = seededRandom(seed);
    answered.current = {};
    ended.current = false;
    setResults({});
    setDone(false);
    setFailed(false);
    startSection({ seed, items: spec.sections.map((s) => s.build(rng)), startedAt: Date.now(), section: 0, endsAt: null });
  };

  const finish = () => {
    if (!run || ended.current) return;
    ended.current = true;
    setDone(true);
    const all = run.items.flat();
    const correct = correctIn(all, answered.current);
    saveDrill({
      kind: 'round',
      mode: spec.id,
      track: spec.track,
      activity: MOCKS.includes(spec) ? 'mock' : 'drill',
      correct,
      total: all.length,
      score: Math.round((100 * correct) / all.length),
      duration_sec: Math.min(roundMinutes(spec) * 60, (Date.now() - run.startedAt) / 1000),
      detail: run.items.map((items, i) => ({ title: spec.sections[i].title, correct: correctIn(items, answered.current), total: items.length })),
    }).catch(() => setFailed(true));
  };
  const endSection = () => {
    if (!run) return;
    if (run.section + 1 === run.items.length) finish();
    else setRun({ ...run, section: run.section + 1, endsAt: null });
  };

  const onTimeUp = useRef<() => void>(() => {});
  useEffect(() => {
    onTimeUp.current = endSection;
  });
  const endsAt = run?.endsAt ?? null;
  useEffect(() => {
    if (!endsAt || done) return;
    const i = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= endsAt) onTimeUp.current();
    }, 1000);
    return () => clearInterval(i);
  }, [endsAt, done]);

  const header = <Stack.Screen options={{ title: spec.title }} />;
  if (!run) {
    return (
      <Screen>
        {header}
        <ThemedText type="heading">{spec.title}</ThemedText>
        <ThemedText type="body">
          {spec.blurb}. {roundMinutes(spec)} minutes.
        </ThemedText>
        {several
          ? spec.sections.map((s, i) => (
              <ThemedText key={s.title} type="body">
                {i + 1}. {s.title}, {s.minutes} min
              </ThemedText>
            ))
          : null}
        <ThemedText type="body" themeColor="textSecondary">
          Like the real thing: no hints, and no right or wrong until the end. Talk through your reasoning aloud.
        </ThemedText>
        <Button label="Start" onPress={begin} />
      </Screen>
    );
  }

  if (done) {
    return (
      <Screen>
        {header}
        <Report spec={spec} run={run} results={results} failed={failed} />
        <Button label="New round" onPress={begin} />
        <Button label="Done" variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }

  const section = spec.sections[run.section];
  const items = run.items[run.section];
  if (!endsAt) {
    return (
      <Screen>
        {header}
        <ProgressBar value={run.section / run.items.length} label="Interview progress" />
        <ThemedText type="heading">Next: {section.title}</ThemedText>
        <ThemedText type="body">
          {items.length} questions, {section.minutes} minutes. Take a breath; the clock starts when you do.
        </ThemedText>
        <Button label="Start this part" onPress={() => startSection(run)} />
      </Screen>
    );
  }

  const { lesson, exercise } = items[index];
  const left = Math.max(0, Math.round((endsAt - now) / 1000));
  const last = index + 1 === items.length;
  const onAnswer = (response: Response) => {
    if (answered.current[exercise.id]) return;
    const correct = grade(exercise, response);
    answered.current = { ...answered.current, [exercise.id]: { response, correct } };
    setResults(answered.current);
    recordExerciseAnswer(lesson, exercise, correct, { seconds: Math.min(600, (Date.now() - stepStarted.current) / 1000) }).catch(() => setFailed(true));
  };
  const onNext = () => {
    stepStarted.current = Date.now();
    if (last) endSection();
    else setIndex(index + 1);
  };
  return (
    <Screen key={exercise.id}>
      {header}
      <ProgressBar value={index / items.length} label={`${section.title} progress`} />
      <View style={styles.head}>
        <ThemedText type="small" themeColor="textSecondary">
          {several ? `${section.title}, question` : 'Question'} {index + 1} of {items.length}
        </ThemedText>
        <ThemedText type="smallBold" themeColor={left < 60 ? 'danger' : 'textSecondary'} style={styles.clock}>
          {formatClock(left)}
        </ThemedText>
      </View>
      <ExerciseStep
        exercise={exercise}
        seed={run.seed}
        result={results[exercise.id]}
        onAnswer={onAnswer}
        onNext={onNext}
        hideFeedback
        nextLabel={!last ? 'Next question' : run.section + 1 === run.items.length ? 'Finish' : 'Finish this part'}
      />
      {!last && !results[exercise.id] ? <Button label="Skip this question" variant="plain" onPress={onNext} /> : null}
      <Button label={several && run.section + 1 < run.items.length ? 'End this part' : 'End the round'} variant="plain" onPress={endSection} />
    </Screen>
  );
}

/** One report for the whole round: the score, each part, then every question. */
function Report({ spec, run, results, failed }: { spec: RoundSpec; run: Run; results: Results; failed: boolean }) {
  const all = run.items.flat();
  const correct = correctIn(all, results);
  const parts = run.items.map((items, i) => ({ title: spec.sections[i].title, correct: correctIn(items, results), total: items.length }));
  const weakest = parts.reduce((a, b) => (b.correct / b.total < a.correct / a.total ? b : a));
  const unreached = all.filter((i) => !results[i.exercise.id]).length;
  return (
    <>
      <ThemedText type="title" accessibilityLabel={`${correct} of ${all.length} right`}>
        {correct}/{all.length}
      </ThemedText>
      {parts.length > 1 ? (
        <>
          {parts.map((p) => (
            <View key={p.title} style={styles.head} accessible accessibilityLabel={`${p.title}: ${p.correct} of ${p.total}`}>
              <ThemedText type="small">{p.title}</ThemedText>
              <ThemedText type="smallBold">
                {p.correct}/{p.total}
              </ThemedText>
            </View>
          ))}
          {weakest.correct < weakest.total ? <ThemedText type="body">Work on {weakest.title.toLowerCase()} first.</ThemedText> : null}
        </>
      ) : null}
      <ThemedText type="body" themeColor="textSecondary">
        {unreached > 0 ? `You did not answer ${unreached}, so watch your pace. ` : ''}Everything you got wrong comes back for review in 3 days.
      </ThemedText>
      {failed ? <ThemedText type="small" themeColor="danger">Some of this round could not be saved.</ThemedText> : null}
      {run.items.map((items, s) => (
        <View key={s} style={styles.part}>
          {parts.length > 1 ? (
            <SectionTitle>{spec.sections[s].title}</SectionTitle>
          ) : null}
          {items.map(({ exercise }, i) => (
            <View key={exercise.id} style={styles.review}>
              <InlineText type="smallBold" text={`${i + 1}. ${exercise.prompt}`} />
              <Answered exercise={exercise} result={results[exercise.id]} />
            </View>
          ))}
        </View>
      ))}
    </>
  );
}

function Answered({ exercise, result }: { exercise: RoundItem['exercise']; result: ExerciseResult | undefined }) {
  if (!result) return <ThemedText type="small" themeColor="danger">Not answered.</ThemedText>;
  const { response } = result;
  const yours = response.kind === 'number' ? response.text : response.kind === 'choice' && 'options' in exercise ? exercise.options[response.index] : null;
  return (
    <>
      {yours ? <InlineText type="small" themeColor="textSecondary" text={`Your answer: ${yours}`} /> : null}
      {exercise.kind === 'multiple-choice' && !result.correct ? <InlineText type="small" text={`Right answer: ${exercise.options[exercise.answer]}`} /> : null}
      <Feedback exercise={exercise} result={result} silent />
    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
  clock: { fontVariant: ['tabular-nums'] },
  part: { gap: Spacing.two, marginTop: Spacing.two },
  review: { gap: Spacing.two, marginTop: Spacing.two },
});
