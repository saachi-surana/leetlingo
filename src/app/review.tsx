import { Stack, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { ExerciseStep } from '@/components/exercise/exercise-step';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Screen } from '@/components/ui/screen';
import { Loading, Message } from '@/components/ui/state';
import { getLesson, locateLesson, type Exercise, type Lesson } from '@/content';
import { logActivity } from '@/db/activity';
import { getDueReviews, removeReviewItem } from '@/db/review';
import { grade, type Response } from '@/lib/grading';
import { recordExerciseAnswer } from '@/lib/lessonProgress';
import type { ExerciseResult } from '@/lib/lessonSession';

const SESSION_LENGTH = 20;
type Item = { lesson: Lesson; exercise: Exercise };

/** Due exercises whose content still exists. Items for removed content are dropped. */
async function loadItems(): Promise<Item[]> {
  const items: Item[] = [];
  for (const r of await getDueReviews(undefined, 'exercise')) {
    if (items.length === SESSION_LENGTH) break;
    const lesson = getLesson(r.source_id);
    const exercise = lesson?.exercises.find((e) => e.id === r.item_id);
    if (lesson && exercise) items.push({ lesson, exercise });
    else await removeReviewItem(r.item_id);
  }
  return items;
}

export default function ReviewScreen() {
  const router = useRouter();
  const [items, setItems] = useState<Item[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<ExerciseResult>();
  const [correct, setCorrect] = useState(0);
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 31));
  const started = useRef(0);
  const stepStarted = useRef(0);
  /** The question being shown, and whether it is answered. Read by handlers, so a double tap counts once. */
  const at = useRef({ index: 0, answered: false });

  useEffect(() => {
    let active = true;
    loadItems().then(
      (list) => {
        if (!active) return;
        started.current = stepStarted.current = Date.now();
        setItems(list);
      },
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, []);

  if (failed) return <Screen><Message title="Could not load your reviews" action="Go back" onAction={() => router.back()} /></Screen>;
  if (!items) return <Screen><Loading /></Screen>;
  if (items.length === 0) {
    return (
      <Screen>
        <Message title="Nothing to review" body="Questions you miss come back after 3 days, then 7." action="Go back" onAction={() => router.back()} />
      </Screen>
    );
  }
  const saveWarning = saveFailed ? (
    <ThemedText type="small" themeColor="danger" accessibilityLiveRegion="polite">
      Some of this review could not be saved.
    </ThemedText>
  ) : null;
  if (index >= items.length) {
    return (
      <Screen>
        {saveWarning}
        <ThemedText type="title">{`${correct}/${items.length}`}</ThemedText>
        <ThemedText type="heading">Review done</ThemedText>
        <ThemedText type="body" themeColor="textSecondary">
          Two right answers in a row clear a question. The rest come back in 3 days.
        </ThemedText>
        <Button label="Done" onPress={() => router.back()} />
      </Screen>
    );
  }

  const { lesson, exercise } = items[index];
  const onAnswer = (response: Response) => {
    if (at.current.index !== index || at.current.answered) return;
    at.current.answered = true;
    const right = grade(exercise, response);
    setResult({ response, correct: right });
    if (right) setCorrect((c) => c + 1);
    const seconds = Math.min(300, Math.round((Date.now() - stepStarted.current) / 1000));
    recordExerciseAnswer(lesson, exercise, right, { seconds }).catch(() => setSaveFailed(true));
  };
  const onNext = () => {
    if (at.current.index !== index) return;
    at.current = { index: index + 1, answered: false };
    stepStarted.current = Date.now();
    setResult(undefined);
    setIndex(index + 1);
    if (index + 1 === items.length) {
      const seconds = Math.min(items.length * 300, (Date.now() - started.current) / 1000);
      logActivity({ kind: 'drill', track: lesson.track, ref_id: 'review', seconds }).catch(() => setSaveFailed(true));
    }
  };
  return (
    <Screen key={exercise.id}>
      <Stack.Screen options={{ title: 'Review' }} />
      {saveWarning}
      <ProgressBar value={(index + (result ? 1 : 0)) / items.length} label="Review progress" />
      <ThemedText type="small" themeColor="textSecondary">
        {locateLesson(lesson.id)?.track.title} · {lesson.title}
      </ThemedText>
      <ExerciseStep exercise={exercise} seed={seed} result={result} onAnswer={onAnswer} onNext={onNext} nextLabel={index + 1 === items.length ? 'Finish' : 'Next question'} />
    </Screen>
  );
}
