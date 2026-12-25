// Results of timed drills and games.

import { logActivity, type ActivityKind } from '@/db/activity';
import { localDateString } from '@/db/attempts';
import { getDb, inTransaction, newId } from '@/db/schema';
import { notifySessionsChanged } from '@/db/sessions';

export type DrillKind = 'math' | 'market' | 'betting' | 'round' | 'poker' | 'trader' | 'estimate';
export type DrillResult<T = unknown> = {
  id: string;
  kind: DrillKind;
  mode: string;
  correct: number;
  total: number;
  score: number;
  duration_sec: number;
  detail: T;
  date: string;
  created_at: string;
};

/** Save a finished drill. It also counts toward the streak. */
export async function saveDrill<T>(r: Omit<DrillResult<T>, 'id' | 'date' | 'created_at'> & { track?: string; activity?: ActivityKind }): Promise<void> {
  const db = await getDb();
  const date = localDateString();
  await inTransaction(db, async () => {
    await db.runAsync(
      `INSERT INTO DrillResult (id, kind, mode, correct, total, score, duration_sec, detail, date, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      newId(),
      r.kind,
      r.mode,
      r.correct,
      r.total,
      r.score,
      Math.max(0, Math.round(r.duration_sec)),
      JSON.stringify(r.detail),
      date,
      new Date().toISOString(),
    );
    await logActivity({ kind: r.activity ?? 'drill', track: r.track ?? 'quant', ref_id: `${r.kind}-${r.mode}`, seconds: r.duration_sec, date });
  });
  notifySessionsChanged();
}

/** Every drill and game, newest first. */
export async function getAllDrills(): Promise<DrillResult[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<DrillResult<string>>('SELECT * FROM DrillResult ORDER BY created_at DESC');
  return rows.map((r) => ({ ...r, detail: JSON.parse(r.detail) as unknown }));
}

/** Newest first. */
export async function getDrills<T>(kind: DrillKind): Promise<DrillResult<T>[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Omit<DrillResult<T>, 'detail'> & { detail: string }>(
    'SELECT * FROM DrillResult WHERE kind = ? ORDER BY created_at DESC',
    kind,
  );
  return rows.map((r) => ({ ...r, detail: JSON.parse(r.detail) as T }));
}

/** The best score per mode. */
export function bestScores(results: readonly DrillResult[]): Map<string, number> {
  const best = new Map<string, number>();
  for (const r of results) best.set(r.mode, Math.max(best.get(r.mode) ?? -Infinity, r.score));
  return best;
}
