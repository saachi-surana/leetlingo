import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ExerciseStep } from '@/components/exercise/exercise-step';
import { RichText } from '@/components/rich-text';
import { ThemedText } from '@/components/themed-text';
import { Appear } from '@/components/ui/appear';
import { Button } from '@/components/ui/button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Row } from '@/components/ui/row';
import { Screen } from '@/components/ui/screen';
import { Loading, Message } from '@/components/ui/state';
import { getLesson, type Lesson } from '@/content';
import { Spacing } from '@/constants/theme';
import { loadSession, saveSession } from '@/db/lessons';
import type { Response } from '@/lib/grading';
import { feel } from '@/lib/haptics';
import { finishAndCompare, type Outcome } from '@/lib/lessonOutcome';
import { recordExerciseAnswer } from '@/lib/lessonProgress';
import { advance, answer, currentExercise, newSession, progress, resumeSession, score, type LessonSession } from '@/lib/lessonSession';

/** Time on one step beyond this is treated as the phone lying on the desk. */
const MAX_STEP_SECONDS = 300;
const newSeed = () => Math.floor(Math.random() * 2 ** 31);

export default function LessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const lesson = useMemo(() => getLesson(id), [id]);
  if (!lesson) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Lesson' }} />
        <Message title="Lesson not found" body="It may have been renamed in an update." action="Go back" onAction={() => router.back()} />
      </Screen>
    );
  }
  return <Player key={lesson.id} lesson={lesson} />;
}

function Player({ lesson }: { lesson: Lesson }) {
  const router = useRouter();
  const [session, showSession] = useState<LessonSession | null>(null);
  // Handlers read this, so a second tap in the same frame sees the first one.
  const latest = useRef<LessonSession | null>(null);
  const setSession = (s: LessonSession | null) => {
    latest.current = s;
    showSession(s);
  };
  const [finished, setFinished] = useState<LessonSession | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const stepStarted = useRef(0);

  useEffect(() => {
    let active = true;
    loadSession(lesson.id)
      .catch(() => null)
      .then((saved) => {
        if (!active) return;
        stepStarted.current = Date.now();
        latest.current = resumeSession(lesson, saved, newSeed());
        showSession(latest.current);
      });
    return () => {
      active = false;
    };
  }, [lesson]);

  const save = (work: Promise<unknown>) => {
    work.then(
      () => setSaveFailed(false),
      () => setSaveFailed(true),
    );
  };

  /** Seconds since the last step, added to the session total. */
  const takeTime = () => {
    const seconds = Math.min(MAX_STEP_SECONDS, Math.round((Date.now() - stepStarted.current) / 1000));
    stepStarted.current = Date.now();
    return seconds;
  };

  const onAnswer = (response: Response) => {
    const session = latest.current;
    const ex = session && currentExercise(lesson, session);
    if (!session || !ex) return;
    const seconds = takeTime();
    const answered = answer(lesson, session, response);
    if (answered === session) return;
    const next = { ...answered, seconds: answered.seconds + seconds };
    setSession(next);
    save(
      (async () => {
        await saveSession(lesson.track, next);
        await recordExerciseAnswer(lesson, ex, next.results[ex.id].correct, {
          seconds,
          response: response.kind === 'self' ? response.text : undefined,
        });
      })(),
    );
  };

  const onNext = () => {
    const session = latest.current;
    if (!session) return;
    const moved = advance(lesson, { ...session, seconds: session.seconds + takeTime() });
    if (moved) {
      setSession(moved);
      save(saveSession(lesson.track, moved));
      return;
    }
    latest.current = null;
    setFinished(session);
    feel('done');
    save(finishAndCompare(lesson, score(lesson, session).ratio, session.seconds).then(setOutcome));
  };

  const restart = () => {
    setFinished(null);
    setOutcome(null);
    stepStarted.current = Date.now();
    setSession(newSession(lesson, newSeed()));
  };

  const exercise = session && currentExercise(lesson, session);
  return (
    <Screen key={finished ? 'done' : (exercise?.id ?? 'read')}>
      <Stack.Screen options={{ title: lesson.title }} />
      {saveFailed ? (
        <ThemedText type="small" themeColor="danger" accessibilityLiveRegion="polite">
          Your last step could not be saved. Keep going; saving is tried again at the next step.
        </ThemedText>
      ) : null}
      {!session ? (
        <Loading label="Opening lesson" />
      ) : finished ? (
        <Summary
          lesson={lesson}
          session={finished}
          outcome={outcome}
          onRestart={restart}
          onDone={() => router.back()}
          onNext={(id) => router.replace({ pathname: '/lesson/[id]', params: { id } })}
          onRemind={() => router.push('/onboarding/notifications')}
        />
      ) : (
        <>
          <ProgressBar value={progress(lesson, session)} label="Lesson progress" />
          {exercise ? (
            <>
              <ThemedText type="small" themeColor="textSecondary">
                Question {session.index + 1} of {lesson.exercises.length}
              </ThemedText>
              <ExerciseStep
                exercise={exercise}
                seed={session.seed}
                result={session.results[exercise.id]}
                onAnswer={onAnswer}
                onNext={onNext}
                nextLabel={session.index + 1 === lesson.exercises.length ? 'Finish' : 'Next question'}
              />
            </>
          ) : (
            <>
              <RichText source={lesson.body} />
              <Button label={`Practice: ${lesson.exercises.length} question${lesson.exercises.length === 1 ? '' : 's'}`} onPress={onNext} />
            </>
          )}
        </>
      )}
    </Screen>
  );
}

type SummaryProps = { lesson: Lesson; session: LessonSession; outcome: Outcome | null; onRestart: () => void; onDone: () => void; onNext: (id: string) => void; onRemind: () => void };
function Summary({ lesson, session, outcome, onRestart, onDone, onNext, onRemind }: SummaryProps) {
  const { correct, total } = score(lesson, session);
  const missed = total - correct;
  const minutes = Math.max(1, Math.round(session.seconds / 60));
  return (
    <View style={styles.summary}>
      <Appear how="pop" style={styles.score}>
        <ThemedText type="title" accessibilityLabel={`${correct} of ${total} correct`}>
          {correct}/{total}
        </ThemedText>
      </Appear>
      <ThemedText type="heading">Lesson complete</ThemedText>
      <ThemedText type="body" themeColor="textSecondary">
        {minutes} min.
        {missed > 0 ? ` ${missed === 1 ? 'The one you missed comes' : `The ${missed} you missed come`} back in 3 days.` : ' Nothing to review.'}
      </ThemedText>
      {outcome ? (
        <Appear style={styles.changes}>
          {outcome.countedToday ? <Row title={`${outcome.streak} day${outcome.streak === 1 ? '' : 's'} in a row`} subtitle="Today is counted." /> : null}
          {outcome.unitDone ? <Row title={`Unit finished: ${outcome.unitDone}`} /> : null}
          {outcome.opened.length > 0 ? <Row title="Now open" subtitle={outcome.opened.join(' · ')} /> : null}
          {outcome.next ? <Button label={`Next: ${outcome.next.title}`} onPress={() => onNext(outcome.next!.id)} /> : null}
          {outcome.offerReminder ? <Button label="Remind me once a day" variant="secondary" onPress={onRemind} /> : null}
        </Appear>
      ) : null}
      <Button label="Done" variant={outcome?.next ? 'secondary' : 'primary'} onPress={onDone} />
      <Button label="Do it again" variant="plain" onPress={onRestart} />
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { gap: Spacing.gap, paddingTop: Spacing.four },
  score: { alignSelf: 'flex-start' },
  changes: { gap: Spacing.gap },
});
