// Finished laptop sessions, and small bits of device state.

import { logActivity } from '@/db/activity';
import { getDb, inTransaction, newId } from '@/db/schema';
import { getOaProjectByNumber } from '@/content/oa';
import { createSignal } from '@/lib/events';
import { decodeResult, normalizeCode } from '@/lib/resultCode';

const signal = createSignal();
/** Laptop, design and mock sessions, and drill results. */
export const subscribeSessions = signal.subscribe;
export const notifySessionsChanged = signal.notify;

export type OaSession = {
  id: string;
  project_id: string;
  lang: string | null;
  levels_passed: number;
  levels_total: number;
  score: number | null;
  duration_sec: number;
  result_code: string | null;
  date: string;
  created_at: string;
};

export type RecordResult = { ok: true; session: OaSession } | { ok: false; reason: 'invalid' | 'unknown-project' | 'duplicate' };

/** Store a session from a result code. Each code counts once. */
export async function recordResultCode(input: string): Promise<RecordResult> {
  const result = decodeResult(input);
  if (!result) return { ok: false, reason: 'invalid' };
  const project = getOaProjectByNumber(result.project);
  if (!project) return { ok: false, reason: 'unknown-project' };
  const db = await getDb();
  const code = normalizeCode(input);
  if (await db.getFirstAsync('SELECT id FROM OaSession WHERE result_code = ?', code)) return { ok: false, reason: 'duplicate' };
  const session: OaSession = {
    id: newId(),
    project_id: project.id,
    lang: result.lang,
    levels_passed: result.levelsPassed,
    levels_total: project.levels.length,
    score: result.score,
    duration_sec: result.minutes * 60,
    result_code: code,
    date: result.date,
    created_at: new Date().toISOString(),
  };
  const columns = Object.keys(session) as (keyof OaSession)[];
  await inTransaction(db, async () => {
    await db.runAsync(
      `INSERT INTO OaSession (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
      ...columns.map((c) => session[c]),
    );
    // A level has to be passed for the day to count.
    if (session.levels_passed > 0) {
      await logActivity({ kind: 'oa', track: 'oa', ref_id: project.id, seconds: session.duration_sec, date: session.date });
    }
  });
  signal.notify();
  return { ok: true, session };
}

/** Newest first. */
export async function getOaSessions(): Promise<OaSession[]> {
  const db = await getDb();
  return db.getAllAsync<OaSession>('SELECT * FROM OaSession ORDER BY date DESC, created_at DESC');
}

export async function getDeviceState<T>(key: string): Promise<T | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM DeviceState WHERE key = ?', key);
  return row ? (JSON.parse(row.value) as T) : null;
}

/** Null removes the key. */
export async function setDeviceState(key: string, value: unknown): Promise<void> {
  const db = await getDb();
  if (value === null) await db.runAsync('DELETE FROM DeviceState WHERE key = ?', key);
  else await db.runAsync('INSERT OR REPLACE INTO DeviceState (key, value) VALUES (?, ?)', key, JSON.stringify(value));
}
