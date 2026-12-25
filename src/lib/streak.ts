import { localDateString } from '@/db/attempts';
import { addDays } from '@/lib/spacedRepetition';

export const FREEZES_PER_MONTH = 2;

export type Streak = {
  /** Days with something finished. A frozen day keeps the streak without adding to it. */
  days: number;
  /** Missed days inside the streak that a freeze covered, newest first. */
  frozen: string[];
  freezesLeft: number;
};

/**
 * The streak ending today, or yesterday while today is still open. A missed day
 * uses one of the two freezes of its calendar month by itself. A freeze is only
 * spent if there is a counted day before the gap, so an ended streak costs none.
 */
export function computeStreak(dates: readonly string[], today: string = localDateString()): Streak {
  const counted = new Set(dates);
  const frozen: string[] = [];
  let gap: string[] = [];
  let days = 0;
  const used = (month: string) => [...frozen, ...gap].filter((d) => d.startsWith(month)).length;
  for (let day = counted.has(today) ? today : addDays(today, -1); ; day = addDays(day, -1)) {
    if (counted.has(day)) {
      days++;
      frozen.push(...gap);
      gap = [];
    } else {
      gap.push(day);
      if (used(day.slice(0, 7)) > FREEZES_PER_MONTH) break;
    }
  }
  const month = today.slice(0, 7);
  return { days, frozen: days > 0 ? frozen : [], freezesLeft: FREEZES_PER_MONTH - (days > 0 ? frozen.filter((d) => d.startsWith(month)).length : 0) };
}
