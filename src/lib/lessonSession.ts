import type { Lesson } from '@/content/types';
import type { Response } from '@/lib/grading';
import { grade } from '@/lib/grading';

export type ExerciseResult = { response: Response; correct: boolean };

/** Everything needed to put a learner back where they were. Saved as JSON. */
export type LessonSession = {
  lessonId: string;
  version: number;
  seed: number;
  /** -1 is the reading page, then one index per exercise. */
  index: number;
  results: Record<string, ExerciseResult>;
  seconds: number;
};

export function newSession(lesson: Pick<Lesson, 'id' | 'version'>, seed: number): LessonSession {
  return { lessonId: lesson.id, version: lesson.version, seed, index: -1, results: {}, seconds: 0 };
}

/** The saved session if it still fits this version of the lesson. */
export function resumeSession(lesson: Lesson, saved: LessonSession | null, seed: number): LessonSession {
  const fits =
    saved !== null &&
    saved.lessonId === lesson.id &&
    saved.version === lesson.version &&
    Number.isInteger(saved.index) &&
    saved.index >= -1 &&
    saved.index < lesson.exercises.length &&
    typeof saved.results === 'object' &&
    saved.results !== null;
  return fits ? saved : newSession(lesson, seed);
}

export function currentExercise(lesson: Lesson, s: LessonSession) {
  return s.index < 0 ? null : (lesson.exercises[s.index] ?? null);
}

/** Record an answer. A second answer to the same exercise is ignored. */
export function answer(lesson: Lesson, s: LessonSession, response: Response): LessonSession {
  const ex = currentExercise(lesson, s);
  if (!ex || s.results[ex.id]) return s;
  return { ...s, results: { ...s.results, [ex.id]: { response, correct: grade(ex, response) } } };
}

/** Move on. Null when the lesson is finished. */
export function advance(lesson: Lesson, s: LessonSession): LessonSession | null {
  const ex = currentExercise(lesson, s);
  if (ex && !s.results[ex.id]) return s;
  return s.index + 1 >= lesson.exercises.length ? null : { ...s, index: s.index + 1 };
}

export function score(lesson: Lesson, s: LessonSession): { correct: number; total: number; ratio: number } {
  const total = lesson.exercises.length;
  const correct = lesson.exercises.filter((e) => s.results[e.id]?.correct).length;
  return { correct, total, ratio: total === 0 ? 0 : correct / total };
}

/** 0 to 1, counting the reading page as one step. */
export function progress(lesson: Lesson, s: LessonSession): number {
  const answered = Object.keys(s.results).length;
  return (answered + (s.index >= 0 ? 1 : 0)) / (lesson.exercises.length + 1);
}
