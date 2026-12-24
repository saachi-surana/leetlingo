// Local notification scheduling (SPEC build order step 9). A client-side
// fallback/supplement to the Worker's server push (SPEC 6e): schedule a local
// reminder at the user's configured notif_time, but only when no optimal/solved
// attempt is already recorded locally for today.
//
// A purely local reminder cannot run "was it solved?" logic at fire time (no
// server, no background evaluation), so we re-evaluate at SCHEDULE time instead:
// this runs on launch and whenever notif_time changes, cancels the previous
// reminder, and schedules a one-shot for the next notif_time that is still
// "unsolved" — today if the time is still ahead and nothing is solved yet,
// otherwise tomorrow. Solving then relaunching pushes the reminder to tomorrow.
//
// Expo-Go-safe: appOwnership is checked and every native call is wrapped so a
// missing permission or unavailable API can never crash the app.

import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { getStreakDates } from '@/db/activity';
import { localDateString } from '@/db/attempts';
import { getConfig } from '@/db/config';

// Stable identifier so each reschedule replaces the prior reminder rather than
// stacking duplicates.
const REMINDER_ID = 'leetlingo-daily-reminder';

// Local scheduled notifications work in Expo Go, but we still guard every call.
const IS_EXPO_GO = Constants.appOwnership === 'expo';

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

/** Whether a streak-counting attempt is already recorded for today (local). */
async function solvedToday(): Promise<boolean> {
  try {
    const dates = await getStreakDates();
    return dates.includes(localDateString());
  } catch {
    return false;
  }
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

/** Best-effort: ensure the Android channel exists before scheduling. */
async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Daily reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  } catch {
    // Channel setup is best-effort; scheduling below is still attempted.
  }
}

/**
 * Cancel the currently scheduled reminder, if any. Safe to call anytime — used
 * on its own when the user clears notif_time, and internally before every
 * reschedule so reminders never stack.
 */
export async function cancelDailyReminder(): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(REMINDER_ID);
  } catch {
    // No matching notification / API unavailable — nothing to cancel.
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

    // Local notifications need permission too; do not prompt here (onboarding
    // owns the prompt) — only schedule when already granted.
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return null;

    await ensureAndroidChannel();

    const fire = nextFireDate(time.hour, time.minute, await solvedToday());

    await Notifications.scheduleNotificationAsync({
      identifier: REMINDER_ID,
      content: {
        title: 'Keep your streak alive 🔥',
        body: "Nothing finished yet today. One lesson or problem keeps the streak going.",
        sound: IS_EXPO_GO ? undefined : 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: fire,
      },
    });

    return fire.toISOString();
  } catch {
    // Any native/permission/API failure: leave the app running without a local
    // reminder. The Worker push (SPEC 6e) remains the guaranteed nudge.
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
