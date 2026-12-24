import { getStreakDates, subscribeActivity } from '@/db/activity';
import { localDateString, subscribeAttempts } from '@/db/attempts';
import { getConfig, subscribeConfig } from '@/db/config';
import { getDeviceState, setDeviceState } from '@/db/sessions';
import { callWorker, workerBase } from '@/lib/workerClient';
import { scheduleDailyReminder } from '@/notifications/schedule';

const REPORTED = 'streak-reported';
const REGISTERED = 'worker-registered';

/**
 * Tell the Worker once that today is counted, so its reminder stays quiet. Uses
 * the same streak rule as the app, including "LeetCode solves only". Returns
 * whether a report was sent.
 */
export async function reportStreakSafe(today: string = localDateString()): Promise<boolean> {
  if (!(await workerBase())) return false;
  if ((await getDeviceState<string>(REPORTED)) === today) return false;
  if (!(await getStreakDates()).includes(today)) return false;
  await callWorker('/activity', { body: { date: today } });
  await setDeviceState(REPORTED, today);
  return true;
}

/** Keep the Worker and the phone's own reminder up to date. Returns a stop function. */
export function watchStreak(): () => void {
  const update = () => {
    // Best effort: a failed report is tried again after the next change.
    reportStreakSafe().catch(() => {});
    scheduleDailyReminder().catch(() => {});
  };
  update();
  const stops = [subscribeActivity(update), subscribeAttempts(update), subscribeConfig(update)];
  return () => stops.forEach((stop) => stop());
}

/** Send the Worker what it needs for polling and reminders. The time zone is the
 *  phone's own, so a trip does not put solves on the wrong day. */
export async function registerWithWorker({ onlyIfChanged = false } = {}): Promise<void> {
  const c = await getConfig();
  if (!c?.leetcode_username) return; // the Worker falls back to its own setting
  const body = {
    leetcode_username: c.leetcode_username,
    // Left out when unknown, so that the Worker keeps one it was given by hand.
    ...(c.push_token ? { push_token: c.push_token } : {}),
    target_companies: c.target_companies,
    notif_time: c.notif_time,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
  const sent = JSON.stringify([c.worker_url, body]);
  if (onlyIfChanged && (await getDeviceState<string>(REGISTERED)) === sent) return;
  await callWorker('/register', { body });
  await setDeviceState(REGISTERED, sent);
}

/** The same in the background: after a trip, or a change that was not sent. */
export async function keepRegistered(): Promise<void> {
  try {
    if (await workerBase()) await registerWithWorker({ onlyIfChanged: true });
  } catch {
    // Offline. Tried again when the app is opened next.
  }
}
