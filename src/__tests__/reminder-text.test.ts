import * as Notifications from 'expo-notifications';

import { logActivity } from '@/db/activity';
import { localDateString } from '@/db/attempts';
import { setConfig } from '@/db/config';
import { resetDbForTests } from '@/db/schema';
import { addDays } from '@/lib/spacedRepetition';
import { reminderText, scheduleDailyReminder } from '@/notifications/schedule';

jest.mock('expo-notifications', () => ({
  AndroidImportance: {},
  SchedulableTriggerInputTypes: { DATE: 'date' },
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
}));
const START = 'Start a streak today';
const KEEP = expect.stringContaining('Keep your streak alive');
const titles = async () => {
  jest.mocked(Notifications.scheduleNotificationAsync).mockClear();
  await scheduleDailyReminder();
  return jest.mocked(Notifications.scheduleNotificationAsync).mock.calls.map(([r]) => r.content.title);
};

it('does not speak of a streak when there is none', () => {
  expect(reminderText([], '2026-03-10').title).toBe(START);
  expect(reminderText(['2026-03-09'], '2026-03-10').title).toEqual(KEEP);
  expect(reminderText(['2026-03-08'], '2026-03-10').title).toEqual(KEEP); // a freeze covers the 9th
  expect(reminderText(['2026-03-01'], '2026-03-10').title).toBe(START);
});

it('sets a whole week, each day with the words that will be true then', async () => {
  jest.useFakeTimers({ now: new Date(2026, 2, 10, 12), doNotFake: ['setImmediate', 'setTimeout', 'setInterval', 'nextTick', 'queueMicrotask', 'performance'] });
  resetDbForTests();
  await setConfig({ notif_time: '19:00' });
  expect(await titles()).toEqual(Array(7).fill(START));

  await logActivity({ kind: 'lesson', ref_id: 'x', track: 'dsa', seconds: 60, date: addDays(localDateString(), -1) });
  // Two freezes cover the first two missed days. After that the streak is over.
  expect(await titles()).toEqual([KEEP, KEEP, KEEP, START, START, START, START]);
  jest.useRealTimers();
});
