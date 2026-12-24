import { LESSON_LOADERS, TRACKS } from './generated';
import type { Lesson, LessonMeta, Track, Unit } from './types';

export * from './types';

export function getTracks(): Track[] {
  return TRACKS;
}

export function getTrack(id: string): Track | undefined {
  return TRACKS.find((t) => t.id === id);
}

export type LessonPlace = { track: Track; unit: Unit; meta: LessonMeta };
let places: Map<string, LessonPlace> | null = null;

/** Where a lesson sits, without loading its content. */
export function locateLesson(id: string): LessonPlace | undefined {
  if (!places) {
    places = new Map();
    for (const track of TRACKS)
      for (const unit of track.units) for (const meta of unit.lessons) places.set(meta.id, { track, unit, meta });
  }
  return places.get(id);
}

/** Load one lesson. Metro evaluates its JSON on first use, then caches it. */
export function getLesson(id: string): Lesson | undefined {
  return LESSON_LOADERS[id]?.();
}
