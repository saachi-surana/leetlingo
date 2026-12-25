// Local notifications: the daily reminder and practice timers. They work in Expo
// Go. The Worker's push is a separate, optional nudge.
//
// A local reminder cannot check at fire time whether you have practiced, so it
// is set again whenever something changes: today is left out once it is counted.
// A whole week is set ahead, or skipping one day would end the reminders.
//
// Every native call is wrapped: a missing permission must never crash the app.

import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { getStreakDates } from '@/db/activity';
import { localDateString } from '@/db/attempts';
import { getConfig } from '@/db/config';
import { computeStreak } from '@/lib/streak';

/** Reminders are set for this many days, then stop until the app is opened. */
export const REMINDER_DAYS = 7;
// Stable identifiers, so setting them again replaces them.
const REMINDER_ID = 'leetlingo-daily-reminder';
const REMINDER_IDS = Array.from({ length: REMINDER_DAYS }, (_, i) => (i === 0 ? REMINDER_ID : `${REMINDER_ID}-${i}`));

// Local scheduled notifications work in Expo Go, but we still guard every call.
const IS_EXPO_GO = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/** Parse "HH:MM" into {hour, minute}, or null when malformed. */
export function parseHHMM(value: string | null): { hour: number; minute: number } | null {
  if (!value) return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

/** What a reminder says on a day with nothing finished yet. A week is set ahead,
 *  so the streak is the one that will be left on that day. */
export function reminderText(streakDates: readonly string[], day: string): { title: string; body: string } {
  return computeStreak(streakDates, day).days === 0
    ? { title: 'Start a streak today', body: 'Nothing finished yet today. One lesson or problem is enough.' }
    : { title: 'Keep your streak alive 🔥', body: 'Nothing finished yet today. One lesson or problem keeps the streak going.' };
}

/**
 * Compute the next fire Date for the reminder given the configured time:
 *   - today at HH:MM when that is still in the future and nothing is solved yet;
 *   - otherwise tomorrow at HH:MM.
 */
export function nextFireDate(
  hour: number,
  minute: number,
  isSolvedToday: boolean,
  now: Date = new Date(),
): Date {
  const fire = new Date(now);
  fire.setHours(hour, minute, 0, 0);
  // Move to tomorrow if today's slot has passed or today is already handled.
  if (isSolvedToday || fire.getTime() <= now.getTime()) {
    fire.setDate(fire.getDate() + 1);
  }
  return fire;
}

/** The next days' reminders, at the same clock time across a clock change. */
export function fireDates(hour: number, minute: number, isSolvedToday: boolean, now: Date = new Date()): Date[] {
  const first = nextFireDate(hour, minute, isSolvedToday, now);
  return REMINDER_IDS.map((_, i) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + i, hour, minute));
}

/** Show alerts while the app is open too: iOS hides them unless told otherwise. */
export function showAlertsInForeground(): void {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

/** Best-effort: ensure the Android channel exists before scheduling. */
async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Daily reminders',
      importance: AndroidImportance.DEFAULT,
    });
  } catch {
    // Channel setup is best-effort; scheduling below is still attempted.
  }
}

/** Whether notifications are allowed, asking first if the user was never asked. Never throws. */
export async function askForNotifications(): Promise<boolean> {
  try {
    // Android shows the prompt only once a channel exists.
    await ensureAndroidChannel();
    const { status } = await Notifications.getPermissionsAsync();
    return status === 'granted' || (await Notifications.requestPermissionsAsync()).status === 'granted';
  } catch {
    return false;
  }
}

/**
 * Cancel the currently scheduled reminder, if any. Safe to call anytime — used
 * on its own when the user clears notif_time, and internally before every
 * reschedule so reminders never stack.
 */
export async function cancelDailyReminder(): Promise<void> {
  for (const id of REMINDER_IDS) {
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
    } catch {
      // Nothing to cancel, or not available here.
    }
  }
}

/**
 * Reschedule the daily local reminder from current Config. Call on launch and
 * whenever notif_time changes. Never throws.
 *
 * Returns the ISO time the reminder is set for, or null when nothing was
 * scheduled (no notif_time, permission denied, or a guarded failure).
 */
export async function scheduleDailyReminder(): Promise<string | null> {
  try {
    const config = await getConfig();
    const time = parseHHMM(config?.notif_time ?? null);

    // Always clear the previous reminder first so a removed/blank time (or a
    // changed one) does not leave a stale notification queued.
    await cancelDailyReminder();
    if (!time) return null;

    // Local notifications need permission too; do not prompt here (setup and
    // Settings do) — only schedule when already granted.
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return null;

    await ensureAndroidChannel();

    const streakDates = await getStreakDates().catch((): string[] => []);
    const dates = fireDates(time.hour, time.minute, streakDates.includes(localDateString()));
    for (const [i, date] of dates.entries()) {
      await Notifications.scheduleNotificationAsync({
        identifier: REMINDER_IDS[i],
        content: {
          ...reminderText(streakDates, localDateString(date)),
          sound: IS_EXPO_GO ? undefined : 'default',
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
      });
    }
    return dates[0].toISOString();
  } catch {
    // Any native/permission/API failure: leave the app running without a local
    // reminder. The Worker push remains the guaranteed nudge.
    return null;
  }
}

const timerAlertId = (key: string) => `leetlingo-timer-${key}`;

/** Tell the user when a practice timer runs out, if notifications are allowed. */
export async function scheduleTimerAlert(key: string, title: string, at: Date): Promise<void> {
  if (Platform.OS === 'web') return;
  const { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') return;
  await ensureAndroidChannel();
  await Notifications.scheduleNotificationAsync({
    identifier: timerAlertId(key),
    content: { title: "Time's up", body: title },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
  });
}

export async function cancelTimerAlert(key: string): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(timerAlertId(key));
}
