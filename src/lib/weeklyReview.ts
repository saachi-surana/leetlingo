// The weekly review: this week beside the one before, and what to do about it.

import type { Activity } from '@/db/activity';
import type { Attempt } from '@/db/attempts';
import type { ExerciseAttempt } from '@/db/lessons';
import type { ReviewItem } from '@/db/review';
import { dailyTotals } from '@/lib/insights';
import { weekStart } from '@/lib/plan';
import { addDays } from '@/lib/spacedRepetition';

type Totals = { minutes: number; finished: number; daysActive: number; answered: number; accuracy: number | null };
export type SkillChange = { track: string; skill: string; answered: number; accuracy: number; before: number | null };
export type WeeklyReview = {
  start: string;
  end: string;
  current: Totals;
  /** The same number of days of the week before, so a Tuesday is compared with a Tuesday. */
  previous: Totals;
  /** Skills practiced this week, weakest first. */
  skills: SkillChange[];
  /** Questions missed this week and not answered correctly since. */
  open: { exercise_id: string; lesson_id: string; misses: number }[];
  /** Reviews that come due in the next 7 days, overdue ones included. */
  dueSoon: number;
};

/** Fewer answers than this say too little about a skill. */
const MIN_ANSWERS = 3;

export function weeklyReview(
  data: { activity: readonly Activity[]; attempts: readonly Attempt[]; answers: readonly ExerciseAttempt[]; reviews: readonly ReviewItem[] },
  today: string,
): WeeklyReview {
  const start = weekStart(today);
  const lastStart = addDays(start, -7);
  const lastSame = addDays(today, -7);
  const between = <T extends { date: string }>(list: readonly T[], from: string, to: string) => list.filter((x) => x.date >= from && x.date <= to);

  const totals = (from: string, to: string): Totals => {
    const days = [...dailyTotals(between(data.activity, from, to), between(data.attempts, from, to)).values()];
    const answers = between(data.answers, from, to);
    return {
      minutes: days.reduce((n, d) => n + d.minutes, 0),
      finished: days.reduce((n, d) => n + d.count, 0),
      daysActive: days.length,
      answered: answers.length,
      accuracy: answers.length === 0 ? null : answers.filter((a) => a.correct).length / answers.length,
    };
  };

  const thisWeek = between(data.answers, start, today);
  const rate = (list: readonly ExerciseAttempt[]) => (list.length < MIN_ANSWERS ? null : list.filter((a) => a.correct).length / list.length);
  const skills: SkillChange[] = [];
  for (const key of new Set(thisWeek.filter((a) => a.skill).map((a) => `${a.track}\n${a.skill}`))) {
    const [track, skill] = key.split('\n');
    const own = (a: ExerciseAttempt) => a.track === track && a.skill === skill;
    const now = thisWeek.filter(own);
    const accuracy = rate(now);
    if (accuracy === null) continue;
    skills.push({ track, skill, answered: now.length, accuracy, before: rate(data.answers.filter((a) => own(a) && a.date < start)) });
  }
  skills.sort((a, b) => a.accuracy - b.accuracy || b.answered - a.answered);

  // Answers come in the order they were given, so the last one per question decides.
  const last = new Map<string, { exercise_id: string; lesson_id: string; misses: number; correct: boolean }>();
  for (const a of thisWeek) {
    const misses = (last.get(a.exercise_id)?.misses ?? 0) + (a.correct ? 0 : 1);
    last.set(a.exercise_id, { exercise_id: a.exercise_id, lesson_id: a.lesson_id, misses, correct: Boolean(a.correct) });
  }
  const open = [...last.values()]
    .filter((x) => !x.correct)
    .sort((a, b) => b.misses - a.misses)
    .map(({ exercise_id, lesson_id, misses }) => ({ exercise_id, lesson_id, misses }));

  return {
    start,
    end: today,
    current: totals(start, today),
    previous: totals(lastStart, lastSame),
    skills,
    open,
    dueSoon: data.reviews.filter((r) => r.due_date <= addDays(today, 7)).length,
  };
}

/** One or two plain sentences on what to do next. Never praise for its own sake. */
export function advice(r: WeeklyReview): string[] {
  const out: string[] = [];
  const weak = r.skills.find((s) => s.accuracy < 0.7);
  if (r.current.finished === 0) return ['Nothing finished yet this week. One five-minute lesson is a fine start.'];
  if (weak) out.push(`Work on ${weak.skill}: ${Math.round(weak.accuracy * 100)}% right this week.`);
  else if (r.skills.length > 0) out.push('No weak skill stands out this week. Move on to harder lessons, or try a mock interview.');
  if (r.current.daysActive * 2 < r.previous.daysActive) out.push('You practiced on far fewer days than last week. Short daily sessions stick better than one long one.');
  if (r.open.length >= 5) out.push(`${r.open.length} missed questions are still open. Go through them before starting something new.`);
  return out.length > 0 ? out : ['Keep going. Answer a few more questions to see which skills need work.'];
}
