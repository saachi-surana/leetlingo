import type { LessonMeta, Track } from '@/content/types';
import type { LessonProgress } from '@/db/lessons';
import { lessonState } from '@/lib/lessonProgress';

export const GOAL_OPTIONS = [5, 10, 20, 30] as const;
export const DEFAULT_GOAL_MINUTES = 10;

export type LessonSuggestion = { track: Track; lesson: LessonMeta; resuming: boolean };

/** Days since 1970 for a local YYYY-MM-DD date, used to rotate tracks daily. */
export function dayNumber(date: string): number {
  return Math.round(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
}

/** The user's tracks. Nothing chosen, or only unknown ids, means all of them. */
export function activeTracks(tracks: readonly Track[], chosen: readonly string[] | null): Track[] {
  const picked = tracks.filter((t) => chosen?.includes(t.id));
  return picked.length > 0 ? picked : [...tracks];
}

/** The next few lessons in one track, in order, that can be started now or that
 *  open up once the earlier ones here are done. */
function upcoming(track: Track, progress: ReadonlyMap<string, LessonProgress>, limit: number): LessonSuggestion[] {
  const all = track.units.flatMap((u) => u.lessons);
  const started = all.filter((l) => lessonState(l, progress) === 'in-progress');
  const planned = new Set<string>();
  const out: LessonSuggestion[] = started.map((lesson) => ({ track, lesson, resuming: true }));
  started.forEach((l) => planned.add(l.id));
  for (const lesson of all) {
    if (out.length >= limit) break;
    if (planned.has(lesson.id) || progress.get(lesson.id)?.status === 'completed') continue;
    const ready = lesson.prerequisites.every((p) => planned.has(p) || progress.get(p)?.status === 'completed');
    if (!ready) continue;
    planned.add(lesson.id);
    out.push({ track, lesson, resuming: false });
  }
  return out.slice(0, limit);
}

/**
 * Lessons to fill the daily goal: one from each active track in turn, starting
 * from a different track each day, until the minutes are covered. Always at
 * least one while anything is left.
 */
export function suggestLessons(
  tracks: readonly Track[],
  progress: ReadonlyMap<string, LessonProgress>,
  goalMinutes: number,
  today: string,
): LessonSuggestion[] {
  if (tracks.length === 0) return [];
  const start = ((dayNumber(today) % tracks.length) + tracks.length) % tracks.length;
  const rotated = [...tracks.slice(start), ...tracks.slice(0, start)];
  const queues = rotated.map((t) => upcoming(t, progress, 6));
  const out: LessonSuggestion[] = [];
  let minutes = 0;
  for (let round = 0; round < 6; round++) {
    for (const q of queues) {
      if (!q[round]) continue;
      if (out.length > 0 && minutes >= goalMinutes) return out;
      out.push(q[round]);
      minutes += q[round].lesson.minutes;
    }
  }
  return out;
}
