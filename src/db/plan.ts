import { getActivity } from '@/db/activity';
import { getAllAttempts, localDateString, SOLVED_RESULTS } from '@/db/attempts';
import { setConfig } from '@/db/config';
import { getDb } from '@/db/schema';
import { notifySessionsChanged } from '@/db/sessions';
import { weekStart, type PracticeKind } from '@/lib/plan';

export type StoredPlan = { preset: string; company: string | null; date: string; minutes_per_day: number; created_at: string };

export async function getPlan(): Promise<StoredPlan | null> {
  const db = await getDb();
  return db.getFirstAsync<StoredPlan>('SELECT preset, company, date, minutes_per_day, created_at FROM InterviewPlan WHERE id = 1');
}

export async function savePlan(p: Omit<StoredPlan, 'created_at'>): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT OR REPLACE INTO InterviewPlan (id, preset, company, date, minutes_per_day, created_at) VALUES (1, ?, ?, ?, ?, ?)',
    p.preset,
    p.company,
    p.date,
    p.minutes_per_day,
    new Date().toISOString(),
  );
  await setConfig({ interview_date: p.date });
  notifySessionsChanged();
}

export async function deletePlan(): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM InterviewPlan');
  await setConfig({ interview_date: null });
  notifySessionsChanged();
}

/** What has been finished since Monday, per kind of practice, plus lessons. */
export async function doneThisWeek(today: string = localDateString()): Promise<{ lessons: number; practice: Record<PracticeKind, number> }> {
  const since = weekStart(today);
  const [activity, attempts] = await Promise.all([getActivity(since), getAllAttempts()]);
  const count = (match: (a: (typeof activity)[number]) => boolean) => activity.filter(match).length;
  const drill = (prefix: string) => count((a) => a.kind === 'drill' && a.ref_id.startsWith(prefix));
  return {
    lessons: count((a) => a.kind === 'lesson'),
    practice: {
      leetcode: new Set(attempts.filter((a) => a.date >= since && (SOLVED_RESULTS.includes(a.result) || a.leetcode_submission_id)).map((a) => a.problem_slug)).size,
      oa: count((a) => a.kind === 'oa'),
      design: count((a) => a.kind === 'design'),
      math: drill('math-'),
      round: drill('round-'),
      games: drill('market-') + drill('betting-') + drill('poker-') + drill('trader-') + drill('estimate-'),
      mock: count((a) => a.kind === 'mock'),
    },
  };
}
