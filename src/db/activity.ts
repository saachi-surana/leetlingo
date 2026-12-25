// Finished pieces of practice. A row here keeps the streak alive; single
// answers do not write one.

import { getSolvedDates, localDateString } from '@/db/attempts';
import { getConfig } from '@/db/config';
import { getDb, newId } from '@/db/schema';
import { createSignal } from '@/lib/events';

export type ActivityKind = 'lesson' | 'drill' | 'oa' | 'design' | 'mock';

export type Activity = {
  id: string;
  date: string;
  kind: ActivityKind;
  track: string;
  ref_id: string;
  seconds: number;
};

const signal = createSignal();
export const subscribeActivity = signal.subscribe;

export async function logActivity(entry: Omit<Activity, 'id' | 'date'> & { date?: string }): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO DailyActivity (id, date, kind, track, ref_id, seconds) VALUES (?, ?, ?, ?, ?, ?)',
    newId(),
    entry.date ?? localDateString(),
    entry.kind,
    entry.track,
    entry.ref_id,
    Math.max(0, Math.round(entry.seconds)),
  );
  signal.notify();
}

export async function getActivity(since = '0000-00-00'): Promise<Activity[]> {
  const db = await getDb();
  return db.getAllAsync<Activity>('SELECT * FROM DailyActivity WHERE date >= ? ORDER BY date DESC, id DESC', since);
}

/**
 * Dates that keep the streak: a LeetCode solve, or finished practice unless the
 * user chose "LeetCode solves only".
 */
export async function getStreakDates(): Promise<string[]> {
  const [solved, config] = await Promise.all([getSolvedDates(), getConfig()]);
  if (config?.streak_leetcode_only) return solved;
  const db = await getDb();
  const rows = await db.getAllAsync<{ date: string }>('SELECT DISTINCT date FROM DailyActivity');
  return [...new Set([...solved, ...rows.map((r) => r.date)])].sort().reverse();
}
