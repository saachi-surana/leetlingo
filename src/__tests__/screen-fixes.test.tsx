// Settings, setup, review and Home when something is refused, fails or is slow.

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';

import HomeScreen from '@/app/(tabs)/index';
import SettingsScreen from '@/app/(tabs)/settings';
import NotificationsStep from '@/app/onboarding/notifications';
import ReviewScreen from '@/app/review';
import { getLesson, getTracks } from '@/content';
import { getConfig, setConfig } from '@/db/config';
import { addReviewItem } from '@/db/review';
import { resetDbForTests } from '@/db/schema';
import * as backup from '@/lib/backup';
import * as progress from '@/lib/lessonProgress';
import * as picker from '@/lib/picker';
import { registerWithWorker } from '@/lib/streakReport';
import * as sync from '@/lib/sync';
import * as today from '@/lib/today';
import * as worker from '@/lib/workerClient';

jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(async () => ({ data: 'token' })),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
  setNotificationHandler: jest.fn(),
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));
const mocked = jest.mocked(Notifications);
/** Never asked before; the user will answer like this. */
function answerPrompt(answer: 'granted' | 'denied') {
  let status = 'undetermined';
  mocked.getPermissionsAsync.mockImplementation(async () => ({ status }) as never);
  mocked.requestPermissionsAsync.mockImplementation(async () => ({ status: (status = answer) }) as never);
}
const { router } = jest.requireMock('expo-router');
const press = async (label: string | RegExp) => fireEvent.press(await screen.findByLabelText(label));
const type = async (label: string, text: string) => fireEvent.changeText(await screen.findByLabelText(label), text);
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 20))));

beforeEach(() => {
  resetDbForTests();
  jest.clearAllMocks();
  answerPrompt('granted');
});
afterEach(() => jest.restoreAllMocks());

describe('reminder permission', () => {
  it('is asked for when a time is saved in Settings', async () => {
    await render(<SettingsScreen />);
    await settle();
    await type('Daily reminder time', '19:00');
    await press('Save');
    expect(await screen.findByText('Saved.')).toBeTruthy();
    expect(mocked.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalled();
  });
  it('refused: the time is kept, and Settings says that notifications are off', async () => {
    answerPrompt('denied');
    await render(<SettingsScreen />);
    await settle();
    await type('Daily reminder time', '19:00');
    await press('Save');
    expect(await screen.findByText(/^Saved\. Notifications are off for Expo Go/)).toBeTruthy();
    expect((await getConfig())?.notif_time).toBe('19:00');
    expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
  it.each([['granted', '19:00'], ['denied', null]] as const)('setup, %s: the stored time is %s', async (answer, time) => {
    answerPrompt(answer);
    await render(<NotificationsStep />);
    await press('Enable reminders');
    await waitFor(() => expect(router.dismissTo).toHaveBeenCalled());
    expect((await getConfig())?.notif_time ?? null).toBe(time);
  });
});

it('coming back to Settings keeps an edited field and refreshes the others', async () => {
  await setConfig({ leetcode_username: 'old', notif_time: '08:00' });
  // Focus runs the effect again, as switching tabs does.
  let focus = () => {};
  const expoRouter = jest.requireMock('expo-router');
  const original = expoRouter.useFocusEffect;
  expoRouter.useFocusEffect = (effect: () => void) => {
    focus = effect;
    original(effect);
  };
  try {
    await render(<SettingsScreen />);
    await screen.findByDisplayValue('old');
    await type('LeetCode username', 'typed');
    await setConfig({ notif_time: '09:00' });
    await act(async () => focus());
    expect(await screen.findByDisplayValue('09:00')).toBeTruthy();
    expect(screen.getByDisplayValue('typed')).toBeTruthy();
  } finally {
    expoRouter.useFocusEffect = original;
  }
});

it('Sync and Back up register a changed username once, and show a failure', async () => {
  await setConfig({ worker_url: 'https://worker.test', leetcode_username: 'old' });
  const call = jest.spyOn(worker, 'callWorker').mockResolvedValue({ ok: true });
  const registered = () => call.mock.calls.filter(([path]) => path === '/register').map(([, o]) => (o!.body as { leetcode_username: string }).leetcode_username);
  jest.spyOn(sync, 'syncFromWorker').mockResolvedValue({ inserted: 0, skipped: false } as never);
  jest.spyOn(backup, 'backupNow').mockResolvedValue({ ok: true, skipped: false } as never);
  await registerWithWorker();
  await render(<SettingsScreen />);
  await screen.findByDisplayValue('old');
  await press('Sync now');
  expect(await screen.findByText('Up to date.')).toBeTruthy();
  expect(registered()).toEqual(['old']); // nothing changed

  await type('LeetCode username', 'new');
  call.mockRejectedValueOnce(new Error('No connection'));
  await press('Back up');
  expect(await screen.findByText('No connection')).toBeTruthy();
  // Still owed, though the name itself is stored by now.
  await press('Sync now');
  expect(await screen.findByText('Up to date.')).toBeTruthy();
  await press('Back up');
  expect(await screen.findByText('Backed up.')).toBeTruthy();
  expect(registered()).toEqual(['old', 'new', 'new']);
});

it('a review goes on when an answer cannot be saved', async () => {
  const lessons = getTracks().flatMap((t) => t.units).flatMap((u) => u.lessons).map((l) => getLesson(l.id)!);
  const [lesson, exercise] = lessons.flatMap((l) => l.exercises.map((e) => [l, e] as const)).find(([, e]) => e.kind === 'multiple-choice')!;
  await addReviewItem({ item_id: exercise.id, kind: 'exercise', track: lesson.track, source_id: lesson.id }, '2020-01-01');
  jest.spyOn(progress, 'recordExerciseAnswer').mockRejectedValue(new Error('disk full'));
  await render(<ReviewScreen />);
  await settle();
  await fireEvent.press((await screen.findAllByRole('radio'))[0]);
  expect(await screen.findByText('Some of this review could not be saved.')).toBeTruthy();
  expect(screen.queryByText('Could not load your reviews')).toBeNull();
  await press('Finish');
  expect(await screen.findByText('Review done')).toBeTruthy();
});

it('Home says "All done" only once the picks are loaded', async () => {
  jest.spyOn(today, 'suggestLessons').mockReturnValue([]);
  const picks = jest.spyOn(picker, 'getDailyPicks').mockReturnValue(new Promise(() => {}));
  const loading = await render(<HomeScreen />);
  await screen.findByText('Daily goal');
  expect(screen.queryByText('All done for today')).toBeNull();
  await loading.unmount();

  picks.mockRejectedValue(new Error('offline'));
  const failed = await render(<HomeScreen />);
  await screen.findByText(/picks could not be loaded/);
  expect(screen.queryByText('All done for today')).toBeNull();
  await failed.unmount();

  picks.mockResolvedValue([]);
  await render(<HomeScreen />);
  expect(await screen.findByText('All done for today')).toBeTruthy();
});
