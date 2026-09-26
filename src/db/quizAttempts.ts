// QuizAttempt CRUD (Learn tab). Records one row per answered concept-quiz
// question. Deliberately separate from the Attempt table: a quiz answer is
// conceptual practice, so it must never count toward the streak or appear
// alongside real coding attempts in Insights. Quiz results DO feed the weakness
// score, but at reduced weight (see src/lib/weakness.ts).

import { localDateString } from '@/db/attempts';
import { getDb } from '@/db/schema';
import type { QuizTopic } from '@/data/quizBank';

export type QuizAttempt = {
  id: string;
  topic: QuizTopic;
  question_id: string;
  correct: boolean;
  date: string; // YYYY-MM-DD, device local
};

/** Row shape as stored in SQLite — correct is 0/1 there. */
type QuizAttemptRow = Omit<QuizAttempt, 'correct'> & { correct: number };

export type NewQuizAttempt = {
  topic: QuizTopic;
  question_id: string;
  correct: boolean;
  date?: string;
};

function toQuizAttempt(row: QuizAttemptRow): QuizAttempt {
  return { ...row, topic: row.topic as QuizTopic, correct: row.correct === 1 };
}

function generateId(): string {
  // Local single-user app — no cross-device collision risk.
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Insert one answered quiz question. */
export async function addQuizAttempt(attempt: NewQuizAttempt): Promise<QuizAttempt> {
  const db = await getDb();
  const id = generateId();
  const date = attempt.date ?? localDateString();
  const res = await db.runAsync(
    `INSERT INTO QuizAttempt (id, topic, question_id, correct, date)
     VALUES (?, ?, ?, ?, ?)`,
    id,
    attempt.topic,
    attempt.question_id,
    attempt.correct ? 1 : 0,
    date,
  );
  if (res.changes !== 1) {
    throw new Error(`addQuizAttempt: expected 1 row inserted, got ${res.changes}`);
  }
  return { id, topic: attempt.topic, question_id: attempt.question_id, correct: attempt.correct, date };
}

/** All quiz attempts, newest first. */
export async function getAllQuizAttempts(): Promise<QuizAttempt[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<QuizAttemptRow>(
    'SELECT * FROM QuizAttempt ORDER BY date DESC',
  );
  return rows.map(toQuizAttempt);
}

/** Per-topic answered/correct counts, for the Learn landing summary. */
export type TopicQuizStats = { topic: QuizTopic; answered: number; correct: number };

export async function getQuizStatsByTopic(): Promise<Map<QuizTopic, TopicQuizStats>> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ topic: string; answered: number; correct: number }>(
    `SELECT topic,
            COUNT(*) AS answered,
            SUM(correct) AS correct
       FROM QuizAttempt
       GROUP BY topic`,
  );
  const map = new Map<QuizTopic, TopicQuizStats>();
  for (const r of rows) {
    map.set(r.topic as QuizTopic, {
      topic: r.topic as QuizTopic,
      answered: r.answered,
      correct: r.correct ?? 0,
    });
  }
  return map;
}
