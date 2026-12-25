// Guided design sessions.

import { DESIGN_STEPS, RUBRIC_AREAS, type DesignStepId, type RubricAreaId } from '@/content/design';
import { logActivity } from '@/db/activity';
import { addReviewItem, recordReviewAnswer, type ReviewItem } from '@/db/review';
import { getDb, newId, together } from '@/db/schema';
import { notifySessionsChanged } from '@/db/sessions';

export type DesignSession = {
  id: string;
  scenario_id: string;
  status: 'in_progress' | 'completed';
  /** Index into DESIGN_STEPS; its length means the review page. */
  step: number;
  notes: Partial<Record<DesignStepId, string>>;
  seconds: Partial<Record<DesignStepId, number>>;
  /** How many hints were opened at each step. */
  hints: Partial<Record<DesignStepId, number>>;
  scores: Partial<Record<RubricAreaId, number>>;
  started_at: string;
  completed_at: string | null;
};
type Row = Omit<DesignSession, 'notes' | 'seconds' | 'hints' | 'scores'> & Record<'notes' | 'seconds' | 'hints' | 'scores', string>;

const toSession = (r: Row): DesignSession => ({
  ...r,
  notes: JSON.parse(r.notes),
  seconds: JSON.parse(r.seconds),
  hints: JSON.parse(r.hints),
  scores: JSON.parse(r.scores),
});

/** The unfinished session for a scenario, or a new one. */
export async function openDesignSession(scenarioId: string): Promise<DesignSession> {
  const db = await getDb();
  const row = await db.getFirstAsync<Row>(
    "SELECT * FROM DesignSession WHERE scenario_id = ? AND status = 'in_progress' ORDER BY started_at DESC",
    scenarioId,
  );
  if (row) return toSession(row);
  const session: DesignSession = { id: newId(), scenario_id: scenarioId, status: 'in_progress', step: 0, notes: {}, seconds: {}, hints: {}, scores: {}, started_at: new Date().toISOString(), completed_at: null };
  await saveDesignSession(session);
  notifySessionsChanged();
  return session;
}

export async function saveDesignSession(s: DesignSession): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO DesignSession (id, scenario_id, status, step, notes, seconds, hints, scores, started_at, completed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    s.id,
    s.scenario_id,
    s.status,
    s.step,
    JSON.stringify(s.notes),
    JSON.stringify(s.seconds),
    JSON.stringify(s.hints),
    JSON.stringify(s.scores),
    s.started_at,
    s.completed_at,
  );
}

export const rubricItemId = (scenarioId: string, area: RubricAreaId) => `${scenarioId}:${area}`;
const target = (scenarioId: string, area: RubricAreaId) => ({ item_id: rubricItemId(scenarioId, area), kind: 'rubric' as const, track: 'system-design', source_id: scenarioId });

export const totalSeconds = (s: DesignSession) => DESIGN_STEPS.reduce((n, x) => n + (s.seconds[x.id] ?? 0), 0);
export const totalScore = (s: DesignSession) => RUBRIC_AREAS.reduce((n, a) => n + (s.scores[a.id] ?? 0), 0);

/** Finish a scored session: weak areas come back for review, and the day counts. */
export async function completeDesignSession(s: DesignSession, today?: string): Promise<DesignSession> {
  const done: DesignSession = { ...s, status: 'completed', step: DESIGN_STEPS.length, completed_at: new Date().toISOString() };
  await together(async () => {
    await saveDesignSession(done);
    for (const area of RUBRIC_AREAS) {
      const score = done.scores[area.id];
      if (score === undefined) continue;
      if (score < 2) await addReviewItem(target(s.scenario_id, area.id), today);
      else await recordReviewAnswer(target(s.scenario_id, area.id), true, today);
    }
    await logActivity({ kind: 'design', track: 'system-design', ref_id: s.scenario_id, seconds: totalSeconds(done), date: today });
  });
  notifySessionsChanged();
  return done;
}

export async function recordRubricReview(item: ReviewItem, solid: boolean): Promise<void> {
  await recordReviewAnswer(item, solid);
  notifySessionsChanged();
}

export async function getDesignSessions(): Promise<DesignSession[]> {
  const db = await getDb();
  return (await db.getAllAsync<Row>('SELECT * FROM DesignSession ORDER BY started_at DESC')).map(toSession);
}

export async function getDesignSession(id: string): Promise<DesignSession | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<Row>('SELECT * FROM DesignSession WHERE id = ?', id);
  return row ? toSession(row) : null;
}
