// Pure summaries behind the Insights screen.

import { canonicalTag } from '@/constants/topics';
import type { Activity } from '@/db/activity';
import type { Attempt, AttemptResult } from '@/db/attempts';
import type { SkillStats } from '@/db/lessons';
import { addDays } from '@/lib/spacedRepetition';

export const RESULT_LABEL: Record<AttemptResult, string> = {
  optimal: 'Optimal',
  solved: 'Solved',
  needed_hints: 'Needed hints',
  couldnt_solve: "Couldn't solve",
};

/** Best to worst. */
export const RESULT_ORDER = Object.keys(RESULT_LABEL) as AttemptResult[];

export function resultBreakdown(attempts: readonly Attempt[]) {
  return RESULT_ORDER.map((result) => ({
    label: RESULT_LABEL[result],
    count: attempts.filter((a) => a.result === result).length,
  }));
}

/** Attempts per LeetCode tag, most first. */
export function tagBreakdown(attempts: readonly Attempt[]) {
  const counts = new Map<string, number>();
  for (const a of attempts) for (const t of new Set(a.tags.map(canonicalTag))) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export type ProblemGroup = { slug: string; attempts: Attempt[]; latest: Attempt };

/** Attempts grouped by problem, most recently attempted first; oldest attempt first inside. */
export function problemBreakdown(attempts: readonly Attempt[]): ProblemGroup[] {
  const bySlug = new Map<string, Attempt[]>();
  for (const a of attempts) bySlug.set(a.problem_slug, [...(bySlug.get(a.problem_slug) ?? []), a]);
  return [...bySlug]
    .map(([slug, list]) => {
      const ordered = [...list].sort((a, b) => a.date.localeCompare(b.date));
      return { slug, attempts: ordered, latest: ordered[ordered.length - 1] };
    })
    .sort((a, b) => b.latest.date.localeCompare(a.latest.date) || a.slug.localeCompare(b.slug));
}

export type DaySummary = { date: string; count: number; minutes: number };

/** Finished practice plus LeetCode attempts, per day. */
export function dailyTotals(activity: readonly Activity[], attempts: readonly Attempt[]): Map<string, DaySummary> {
  const days = new Map<string, DaySummary>();
  const add = (date: string, seconds: number) => {
    const d = days.get(date) ?? { date, count: 0, minutes: 0 };
    days.set(date, { date, count: d.count + 1, minutes: d.minutes + seconds / 60 });
  };
  for (const a of activity) add(a.date, a.seconds);
  for (const a of attempts) add(a.date, a.time_spent_sec);
  return days;
}

/** Whole weeks ending with this one, Sunday first. Days after today are null. */
export function calendarWeeks(days: ReadonlyMap<string, DaySummary>, today: string, weeks: number): (DaySummary | null)[][] {
  const weekday = new Date(`${today}T12:00:00`).getDay();
  const first = addDays(today, -weekday - 7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = addDays(first, w * 7 + d);
      return date > today ? null : (days.get(date) ?? { date, count: 0, minutes: 0 });
    }),
  );
}

/** Shade 0 (nothing) to 4, by number of things finished. */
export const shade = (count: number): 0 | 1 | 2 | 3 | 4 => (count === 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : count <= 4 ? 3 : 4);

export type TrackSummary = { track: string; answered: number; accuracy: number | null; minutes: number };

/** Time comes from finished sessions; accuracy from every answer. */
export function trackSummaries(trackIds: readonly string[], stats: readonly SkillStats[], activity: readonly Activity[]): TrackSummary[] {
  return trackIds.map((track) => {
    const own = stats.filter((s) => s.track === track);
    const answered = own.reduce((n, s) => n + s.answered, 0);
    const correct = own.reduce((n, s) => n + s.correct, 0);
    const seconds = activity.filter((a) => a.track === track).reduce((n, a) => n + a.seconds, 0);
    return { track, answered, accuracy: answered === 0 ? null : correct / answered, minutes: seconds / 60 };
  });
}

export type WeakSkill = { track: string; skill: string; answered: number; accuracy: number };

/** Lowest accuracy first, among skills with enough answers to mean something. */
export function weakestSkills(stats: readonly SkillStats[], limit = 5, minAnswers = 4): WeakSkill[] {
  return stats
    .filter((s) => s.skill !== null && s.answered >= minAnswers && s.correct < s.answered)
    .map((s) => ({ track: s.track, skill: s.skill!, answered: s.answered, accuracy: s.correct / s.answered }))
    .sort((a, b) => a.accuracy - b.accuracy || b.answered - a.answered)
    .slice(0, limit);
}

export function formatMinutes(minutes: number): string {
  const m = Math.round(minutes);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}
