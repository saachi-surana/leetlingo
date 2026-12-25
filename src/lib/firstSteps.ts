// The first screen's choices, and the lesson each one starts with.

import type { Track } from '@/content/types';
import type { LessonProgress } from '@/db/lessons';
import { lessonState, nextLesson } from '@/lib/lessonProgress';

export type Start = { id: string; title: string; blurb: string; /** Null for all tracks. */ tracks: string[] | null; /** Shown first. Skips the basics. */ lesson: string };

export const STARTS: Start[] = [
  { id: 'software', title: 'Software interviews', blurb: 'Algorithms, assessments, system design, SQL, AI-assisted rounds and behavioral questions.', tracks: ['dsa', 'oa', 'system-design', 'ai-assisted', 'sql', 'behavioral'], lesson: 'pat-read-constraints' },
  { id: 'quant', title: 'Quant trading', blurb: 'Probability, expected value, betting and market making from zero, with algorithms and C++ beside it.', tracks: ['quant', 'dsa', 'cpp'], lesson: 'quant-count-multiply' },
  { id: 'oa', title: 'Online assessments', blurb: 'Timed projects and sets for your laptop, and the habits that earn points.', tracks: ['oa', 'dsa'], lesson: 'oa-formats' },
  { id: 'all', title: 'Everything', blurb: 'All tracks. Home takes turns between them.', tracks: null, lesson: 'pat-read-constraints' },
];

/** The lesson to open right after setup, if it can be started. */
export function firstLesson(start: Start, progress: ReadonlyMap<string, LessonProgress>, getTrack: (id: string) => Track | undefined): string | null {
  const track = getTrack(start.tracks?.[0] ?? 'dsa');
  if (!track) return null;
  const chosen = track.units.flatMap((u) => u.lessons).find((l) => l.id === start.lesson);
  if (chosen && ['available', 'in-progress'].includes(lessonState(chosen, progress))) return chosen.id;
  return nextLesson(track, progress)?.id ?? null;
}
