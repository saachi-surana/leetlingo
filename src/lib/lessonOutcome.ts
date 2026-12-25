// Finish a lesson, and say what that changed.

import { getTrack, type Lesson, type LessonMeta } from '@/content';
import { getStreakDates } from '@/db/activity';
import { localDateString } from '@/db/attempts';
import { getConfig } from '@/db/config';
import { getProgressMap } from '@/db/lessons';
import { finishLesson, lessonState, nextLesson } from '@/lib/lessonProgress';
import { computeStreak } from '@/lib/streak';

export type Outcome = {
  streak: number;
  /** This lesson is what made today count. */
  countedToday: boolean;
  /** Titles of lessons that just opened. */
  opened: string[];
  /** Title of the unit, when this was its last unfinished lesson. */
  unitDone: string | null;
  next: LessonMeta | null;
  /** The first finished lesson is a good moment to offer a reminder. */
  offerReminder: boolean;
};

export async function finishAndCompare(lesson: Lesson, ratio: number, seconds: number, today = localDateString()): Promise<Outcome> {
  const [datesBefore, before] = await Promise.all([getStreakDates(), getProgressMap()]);
  await finishLesson(lesson, ratio, seconds, today);
  const [dates, after, config] = await Promise.all([getStreakDates(), getProgressMap(), getConfig()]);
  const track = getTrack(lesson.track);
  const all = track?.units.flatMap((u) => u.lessons) ?? [];
  const unit = track?.units.find((u) => u.id === lesson.unit);
  const first = before.get(lesson.id)?.status !== 'completed';
  return {
    streak: computeStreak(dates, today).days,
    countedToday: dates.includes(today) && !datesBefore.includes(today),
    opened: all.filter((l) => lessonState(l, before) === 'locked' && lessonState(l, after) === 'available').map((l) => l.title),
    unitDone: first && unit?.lessons.every((l) => after.get(l.id)?.status === 'completed') ? unit.title : null,
    next: track ? nextLesson(track, after) : null,
    offerReminder: !config?.notif_time && [...after.values()].filter((p) => p.status === 'completed').length === 1,
  };
}
