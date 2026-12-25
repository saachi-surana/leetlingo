// One short line on why an item is in Today.

import type { LessonMeta, Track } from '@/content/types';
import type { LessonProgress } from '@/db/lessons';

export const WHY_REVIEW = 'You missed these before, and today they are due.';
export const WHY_DESIGN = 'You scored these low in a design session.';

export function whyLesson({ track, lesson, resuming, planned }: { track: Track; lesson: LessonMeta; resuming: boolean; planned: boolean }, progress: ReadonlyMap<string, LessonProgress>): string {
  if (resuming) return 'You stopped part way through.';
  if (planned) return 'Next in your interview plan.';
  const all = track.units.flatMap((u) => u.lessons);
  const before = lesson.prerequisites.map((id) => all.find((l) => l.id === id)).find((l) => l && progress.get(l.id)?.status === 'completed');
  if (before) return `Builds on “${before.title}”, which you finished.`;
  return all.some((l) => progress.get(l.id)?.status === 'completed') ? 'Next in this track.' : 'The start of a track you chose.';
}

/** Weakness at or above this is worth naming. The neutral score is 0.5. */
const WEAK = 0.55;

export function whyPick(
  pick: { reason: 'resurface' | 'weakness'; tags: readonly string[]; difficulty: string },
  weakness: Readonly<Record<string, number>>,
  topicOf: (tag: string) => string | null,
): string {
  if (pick.reason === 'resurface') return 'You needed help with it last time.';
  const weakest = [...pick.tags].sort((a, b) => (weakness[b] ?? 0) - (weakness[a] ?? 0))[0];
  if (weakest !== undefined && (weakness[weakest] ?? 0) >= WEAK) return `${topicOf(weakest) ?? weakest} is one of your weak topics.`;
  return `A new ${pick.difficulty} problem at your level.`;
}
