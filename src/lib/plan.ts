// Interview plans. Only the choices are stored; the weeks are worked out again
// from what is still undone, so missed days spread themselves over the rest.

import type { LessonMeta, Track } from '@/content/types';
import type { LessonProgress } from '@/db/lessons';
import { addDays } from '@/lib/spacedRepetition';
import { dayNumber } from '@/lib/today';

export type PracticeKind = 'leetcode' | 'oa' | 'design' | 'math' | 'round' | 'mock' | 'games';
/** What one session of each kind is, and roughly how long it takes. */
export const PRACTICE: Record<PracticeKind, { title: string; minutes: number }> = {
  leetcode: { title: 'LeetCode problems', minutes: 30 },
  oa: { title: 'Laptop OA sessions', minutes: 90 },
  design: { title: 'Design interviews', minutes: 45 },
  math: { title: 'Mental math drills', minutes: 5 },
  round: { title: 'Quant rounds', minutes: 30 },
  mock: { title: 'Mock interviews', minutes: 35 },
  games: { title: 'Trading games', minutes: 10 },
};

export type Preset = {
  id: string;
  title: string;
  blurb: string;
  /** Share of lesson time per track. */
  lessons: Record<string, number>;
  /** Sessions per full week, most important first. */
  practice: [PracticeKind, number][];
};
export const PRESETS: Preset[] = [
  { id: 'swe', title: 'General software', blurb: 'A bit of everything, led by algorithms', lessons: { dsa: 4, 'system-design': 3, oa: 2, sql: 1, 'ai-assisted': 1, behavioral: 1 }, practice: [['leetcode', 4], ['mock', 1], ['oa', 0.5], ['design', 0.5]] },
  { id: 'quant', title: 'Quant trading', blurb: 'Probability, mental math and market making', lessons: { quant: 8, dsa: 1, cpp: 1 }, practice: [['math', 5], ['round', 1], ['games', 2], ['leetcode', 1]] },
  { id: 'oa', title: 'Online assessments', blurb: 'Progressive projects and timed sets', lessons: { oa: 5, dsa: 3, 'ai-assisted': 2 }, practice: [['oa', 2], ['leetcode', 3]] },
  { id: 'design', title: 'System design', blurb: 'Building blocks, then full design interviews', lessons: { 'system-design': 8, dsa: 1, 'ai-assisted': 1 }, practice: [['design', 2], ['leetcode', 2], ['mock', 0.5]] },
];
export const getPreset = (id: string): Preset => PRESETS.find((p) => p.id === id) ?? PRESETS[0];

export type PlanChoices = {
  preset: string;
  date: string;
  minutesPerDay: number;
  /** The day the plan was made. Weeks are counted from it, so that something due
   *  every other week gets its turn. Today when left out. */
  from?: string;
  /** Practice finished since Monday. */
  done?: Partial<Record<PracticeKind, number>>;
};
export type PlanWeek = {
  /** First and last day, both included. The last week ends the day before. */
  start: string;
  end: string;
  lessons: { track: string; lesson: LessonMeta }[];
  practice: { kind: PracticeKind; count: number }[];
  /** The final days: only practice and review, nothing new. */
  taper: boolean;
};
export type Plan = {
  daysLeft: number;
  weeks: PlanWeek[];
  /** Lessons in the plan's tracks that do not fit before the date. */
  leftOver: number;
};

/** Days before the interview without new lessons. */
const TAPER_DAYS = 3;
/** Practice takes at most this share of a week; the rest is lessons. */
const PRACTICE_SHARE = 0.5;

/** Undone lessons in plan order: each pick goes to the track furthest behind
 *  its share, and lessons inside a track keep their order. */
function lessonQueue(preset: Preset, tracks: readonly Track[], progress: ReadonlyMap<string, LessonProgress>) {
  const queues = tracks
    .filter((t) => preset.lessons[t.id])
    .map((t) => ({ track: t.id, share: preset.lessons[t.id], given: 0, lessons: t.units.flatMap((u) => u.lessons).filter((l) => progress.get(l.id)?.status !== 'completed') }));
  const out: { track: string; lesson: LessonMeta }[] = [];
  for (;;) {
    const open = queues.filter((q) => q.lessons.length > 0);
    if (open.length === 0) return out;
    const next = open.reduce((a, b) => ((b.given + b.lessons[0].minutes) / b.share < (a.given + a.lessons[0].minutes) / a.share ? b : a));
    const lesson = next.lessons.shift()!;
    next.given += lesson.minutes;
    out.push({ track: next.track, lesson });
  }
}

export function buildPlan(choices: PlanChoices, tracks: readonly Track[], progress: ReadonlyMap<string, LessonProgress>, today: string): Plan {
  const preset = getPreset(choices.preset);
  const daysLeft = dayNumber(choices.date) - dayNumber(today);
  const queue = lessonQueue(preset, tracks, progress);
  const weeks: PlanWeek[] = [];
  const taperFrom = addDays(choices.date, -TAPER_DAYS);
  // Fractions such as "every other week" carry over until they make a whole one.
  const owed = new Map<PracticeKind, number>();
  // Weeks in a row in which a kind was due and did not fit.
  const missed = new Map<PracticeKind, number>();

  for (let start = choices.from && choices.from < today ? choices.from : today; start < choices.date; ) {
    const weekday = (new Date(`${start}T12:00:00`).getDay() + 6) % 7; // Monday is 0
    const sunday = addDays(start, 6 - weekday);
    const lastDay = addDays(choices.date, -1);
    const end = sunday < lastDay ? sunday : lastDay;
    // Practice is planned for the whole week, whatever day it is, or a session
    // that is still undone would vanish from the plan as the week goes on.
    const days = dayNumber(end) - dayNumber(start) + 1;
    const newDays = Math.max(0, Math.min(days, dayNumber(taperFrom) - dayNumber(start)));
    const capacity = days * choices.minutesPerDay;

    let practiceLeft = newDays === 0 ? capacity : capacity * PRACTICE_SHARE;
    let practice: PlanWeek['practice'] = [];
    // Whatever has waited longest goes first, so a long session such as an OA
    // is not squeezed out every week by short ones.
    const due = preset.practice.map(([kind, perWeek]) => ({ kind, perWeek, due: (owed.get(kind) ?? 0) + (perWeek * days) / 7 }));
    due.sort((x, y) => (missed.get(y.kind) ?? 0) - (missed.get(x.kind) ?? 0));
    for (const d of due) {
      const { minutes } = PRACTICE[d.kind];
      let count = Math.max(0, Math.min(Math.floor(d.due + 0.25), Math.floor(practiceLeft / minutes + 0.2)));
      // With little time a day, a laptop session is longer than the share for
      // practice. After waiting for a turn it gets most of a week.
      const long = count === 0 && practice.length === 0 && missed.has(d.kind) && minutes <= capacity;
      if (long) count = 1;
      // What was skipped is not piled up beyond one session.
      owed.set(d.kind, long ? 0 : Math.min(d.due - count, Math.max(1, d.perWeek)));
      if (count > 0) missed.delete(d.kind);
      else if (d.due >= 0.75) missed.set(d.kind, (missed.get(d.kind) ?? 0) + 1);
      if (count > 0) practice.push({ kind: d.kind, count });
      practiceLeft -= count * minutes;
    }

    const nextWeek = addDays(end, 1);
    if (nextWeek <= today) {
      start = nextWeek; // over: it only decides what is owed now
      continue;
    }
    const current = start <= today;
    if (current) practice = practice.map((p) => ({ ...p, count: p.count - (choices.done?.[p.kind] ?? 0) })).filter((p) => p.count > 0);
    const from = current ? today : start;
    const daysLeftInWeek = dayNumber(end) - dayNumber(from) + 1;
    const newDaysLeft = Math.max(0, Math.min(daysLeftInWeek, dayNumber(taperFrom) - dayNumber(from)));
    const rest = daysLeftInWeek * choices.minutesPerDay;
    // Late in a week, undone practice must not push out every lesson.
    const forLessons = Math.max(from > start ? rest * (1 - PRACTICE_SHARE) : 0, rest - practice.reduce((n, p) => n + p.count * PRACTICE[p.kind].minutes, 0));
    let lessonMinutes = Math.min(newDaysLeft * choices.minutesPerDay, forLessons);
    const lessons: PlanWeek['lessons'] = [];
    while (queue.length > 0 && lessonMinutes >= queue[0].lesson.minutes / 2) {
      const item = queue.shift()!;
      lessons.push(item);
      lessonMinutes -= item.lesson.minutes;
    }
    weeks.push({ start: from, end, lessons, practice, taper: newDaysLeft === 0 });
    start = nextWeek;
  }
  return { daysLeft, weeks, leftOver: queue.length };
}

/** Minutes a day that would fit everything, in steps of 5; null if none up to two hours does. */
export function minutesToFinish(choices: PlanChoices, tracks: readonly Track[], progress: ReadonlyMap<string, LessonProgress>, today: string): number | null {
  for (let m = choices.minutesPerDay + 5; m <= 120; m += 5) if (buildPlan({ ...choices, minutesPerDay: m }, tracks, progress, today).leftOver === 0) return m;
  return null;
}

/** Lessons for today from this week's part of the plan: enough for the daily
 *  minutes, at least one, and only what can be opened in that order. */
export function planLessons(plan: Plan, progress: ReadonlyMap<string, LessonProgress>, minutes: number): PlanWeek['lessons'] {
  const out: PlanWeek['lessons'] = [];
  const planned = new Set<string>();
  let total = 0;
  for (const item of plan.weeks[0]?.lessons ?? []) {
    if (out.length > 0 && total >= minutes) break;
    if (!item.lesson.prerequisites.every((p) => planned.has(p) || progress.get(p)?.status === 'completed')) continue;
    planned.add(item.lesson.id);
    out.push(item);
    total += item.lesson.minutes;
  }
  return out;
}

/** Monday of the week a date is in. */
export function weekStart(date: string): string {
  return addDays(date, -((new Date(`${date}T12:00:00`).getDay() + 6) % 7));
}
