import type { Exercise, Lesson, LessonMeta, Track } from '@/content/types';
import { logActivity } from '@/db/activity';
import { addExerciseAttempt, completeLesson, type LessonProgress } from '@/db/lessons';
import { recordReviewAnswer } from '@/db/review';
import { together } from '@/db/schema';
import { updateWeaknessForQuiz } from '@/lib/weakness';

/** Save one answer and everything that follows from it. */
export async function recordExerciseAnswer(
  lesson: Pick<Lesson, 'id' | 'track' | 'skill'>,
  exercise: Exercise,
  correct: boolean,
  options: { seconds?: number; response?: string; today?: string } = {},
): Promise<void> {
  const skill = exercise.skill ?? lesson.skill ?? null;
  await together(async () => {
    await addExerciseAttempt({
      exercise_id: exercise.id,
      lesson_id: lesson.id,
      track: lesson.track,
      skill,
      correct,
      seconds: options.seconds,
      response: options.response,
      date: options.today,
    });
    await recordReviewAnswer({ item_id: exercise.id, kind: 'exercise', track: lesson.track, source_id: lesson.id }, correct, options.today);
  });
  // Only DSA skills are LeetCode tags, which is what daily picks read.
  if (lesson.track === 'dsa' && skill) await updateWeaknessForQuiz(skill, correct);
}

export async function finishLesson(
  lesson: Pick<Lesson, 'id' | 'track'>,
  ratio: number,
  seconds: number,
  today?: string,
): Promise<void> {
  await together(async () => {
    await completeLesson(lesson.track, lesson.id, ratio);
    await logActivity({ kind: 'lesson', track: lesson.track, ref_id: lesson.id, seconds, date: today });
  });
}

export type LessonState = 'completed' | 'in-progress' | 'available' | 'locked';

/** A lesson is locked until every prerequisite has been completed. */
export function lessonState(meta: LessonMeta, progress: ReadonlyMap<string, LessonProgress>): LessonState {
  const own = progress.get(meta.id);
  if (own?.status === 'completed') return 'completed';
  if (own) return 'in-progress';
  return meta.prerequisites.every((p) => progress.get(p)?.status === 'completed') ? 'available' : 'locked';
}

/** What to do next in a track: something started, else the first open lesson. */
export function nextLesson(track: Track, progress: ReadonlyMap<string, LessonProgress>): LessonMeta | null {
  const all = track.units.flatMap((u) => u.lessons);
  return (
    all.find((l) => lessonState(l, progress) === 'in-progress') ??
    all.find((l) => lessonState(l, progress) === 'available') ??
    null
  );
}

export function trackCompletion(track: Track, progress: ReadonlyMap<string, LessonProgress>) {
  const all = track.units.flatMap((u) => u.lessons);
  const done = all.filter((l) => progress.get(l.id)?.status === 'completed').length;
  return { done, total: all.length };
}
