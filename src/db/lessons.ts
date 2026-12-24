// Lesson progress and exercise answers.

import { localDateString } from '@/db/attempts';
import { getDb, newId } from '@/db/schema';
import { createSignal } from '@/lib/events';
import type { LessonSession } from '@/lib/lessonSession';

export type LessonStatus = 'in_progress' | 'completed';
export type LessonProgress = {
  lesson_id: string;
  track: string;
  status: LessonStatus;
  best_score: number | null;
  completions: number;
  updated_at: string;
  completed_at: string | null;
};

const signal = createSignal();
export const subscribeLessons = signal.subscribe;

const COLUMNS = 'lesson_id, track, status, best_score, completions, updated_at, completed_at';

export async function getProgressMap(): Promise<Map<string, LessonProgress>> {
  const db = await getDb();
  const rows = await db.getAllAsync<LessonProgress>(`SELECT ${COLUMNS} FROM LessonProgress`);
  return new Map(rows.map((r) => [r.lesson_id, r]));
}

/** The saved session, or null when there is none or it cannot be read. */
export async function loadSession(lessonId: string): Promise<LessonSession | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ state: string | null }>(
    'SELECT state FROM LessonProgress WHERE lesson_id = ?',
    lessonId,
  );
  if (!row?.state) return null;
  try {
    return JSON.parse(row.state) as LessonSession;
  } catch {
    return null;
  }
}

/** Save the place in a lesson. A finished lesson being repeated stays completed. */
export async function saveSession(track: string, session: LessonSession): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO LessonProgress (lesson_id, track, status, state, updated_at) VALUES (?, ?, 'in_progress', ?, ?)
     ON CONFLICT(lesson_id) DO UPDATE SET state = excluded.state, updated_at = excluded.updated_at`,
    session.lessonId,
    track,
    JSON.stringify(session),
    new Date().toISOString(),
  );
  signal.notify();
}

export async function completeLesson(track: string, lessonId: string, score: number): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO LessonProgress (lesson_id, track, status, best_score, completions, state, updated_at, completed_at)
     VALUES (?, ?, 'completed', ?, 1, NULL, ?, ?)
     ON CONFLICT(lesson_id) DO UPDATE SET
       status = 'completed',
       best_score = MAX(COALESCE(best_score, 0), excluded.best_score),
       completions = completions + 1,
       state = NULL,
       updated_at = excluded.updated_at,
       completed_at = COALESCE(completed_at, excluded.completed_at)`,
    lessonId,
    track,
    score,
    now,
    now,
  );
  signal.notify();
}

export type NewExerciseAttempt = {
  exercise_id: string;
  lesson_id: string;
  track: string;
  skill?: string | null;
  correct: boolean;
  response?: string | null;
  seconds?: number;
  date?: string;
};
export type ExerciseAttempt = {
  id: string;
  exercise_id: string;
  lesson_id: string;
  track: string;
  skill: string | null;
  correct: number;
  response: string | null;
  seconds: number;
  date: string;
};

export async function addExerciseAttempt(a: NewExerciseAttempt): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO ExerciseAttempt (id, exercise_id, lesson_id, track, skill, correct, response, seconds, date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    newId(),
    a.exercise_id,
    a.lesson_id,
    a.track,
    a.skill ?? null,
    a.correct ? 1 : 0,
    a.response ?? null,
    Math.max(0, Math.round(a.seconds ?? 0)),
    a.date ?? localDateString(),
  );
}

/** Every answer, oldest first. */
export async function getExerciseAttempts(): Promise<ExerciseAttempt[]> {
  const db = await getDb();
  return db.getAllAsync<ExerciseAttempt>('SELECT * FROM ExerciseAttempt ORDER BY date, rowid');
}

export type SkillStats = { track: string; skill: string | null; answered: number; correct: number; seconds: number };

/** Answers grouped by track and skill. */
export async function getSkillStats(): Promise<SkillStats[]> {
  const db = await getDb();
  return db.getAllAsync<SkillStats>(
    `SELECT track, skill, COUNT(*) AS answered, SUM(correct) AS correct, SUM(seconds) AS seconds
       FROM ExerciseAttempt GROUP BY track, skill`,
  );
}
