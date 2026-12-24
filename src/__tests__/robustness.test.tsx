// Attempts to break the app: nothing set up, damaged data,
// travel, clock changes, New Year and double taps.

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';

import HomeScreen from '@/app/(tabs)/index';
import InsightsScreen from '@/app/(tabs)/insights';
import LearnScreen from '@/app/(tabs)/learn';
import PracticeScreen from '@/app/(tabs)/practice';
import SettingsScreen from '@/app/(tabs)/settings';
import DesignScreen from '@/app/design/index';
import InterviewScreen from '@/app/interview';
import LessonScreen from '@/app/lesson/[id]';
import LogScreen from '@/app/log';
import MockScreen from '@/app/mock';
import OaScreen from '@/app/oa/index';
import OaCodeScreen from '@/app/oa/code';
import PlanScreen from '@/app/plan';
import QuantScreen from '@/app/quant/index';
import ReviewScreen from '@/app/review';
import RoundScreen from '@/app/round';
import SearchScreen from '@/app/search';
import StoriesScreen from '@/app/stories/index';
import StoryScreen from '@/app/stories/[id]';
import WeekScreen from '@/app/week';
import { getLesson, getTracks } from '@/content';
import { getActivity, logActivity } from '@/db/activity';
import { getAllAttempts, localDateString } from '@/db/attempts';
import { getExerciseAttempts, getProgressMap } from '@/db/lessons';
import { getDrills } from '@/db/drills';
import { addReviewItem } from '@/db/review';
import { getDb, resetDbForTests } from '@/db/schema';
import { getOaSessions } from '@/db/sessions';
import { getStories } from '@/db/stories';
import { BACKUP_VERSION, parseBackupFile } from '@/lib/backup';
import { buildPlan } from '@/lib/plan';
import { encodeResult } from '@/lib/resultCode';
import { addDays } from '@/lib/spacedRepetition';
import { computeStreak } from '@/lib/streak';
import { weeklyReview } from '@/lib/weeklyReview';
import { fireDates, REMINDER_DAYS } from '@/notifications/schedule';

// Needs a real navigator; leave-guard.test.tsx covers it.
jest.mock('@/hooks/use-confirm-leave', () => ({ useConfirmLeave: () => () => jest.requireMock('expo-router').router.back() }));
const { __setParams, router } = jest.requireMock('expo-router');
beforeEach(() => {
  resetDbForTests();
  __setParams({});
  jest.clearAllMocks();
});
afterEach(() => jest.useRealTimers());

/** Two taps before the screen has a chance to change. */
async function doubleTap(label: string | RegExp) {
  const button = await screen.findByLabelText(label);
  await act(async () => {
    fireEvent.press(button);
    fireEvent.press(button);
  });
}

describe('first launch, nothing set', () => {
  it.each([
    ['Home', HomeScreen, 'Today'],
    ['Learn', LearnScreen, 'Learn'],
    ['Practice', PracticeScreen, 'Practice'],
    ['Insights', InsightsScreen, 'Insights'],
    ['Settings', SettingsScreen, 'Settings'],
    ['Week', WeekScreen, 'Since Monday'],
    ['Plan', PlanScreen, 'When?'],
    ['Review', ReviewScreen, 'Nothing to review'],
    ['Mock', MockScreen, /Several timed parts/],
    ['Design', DesignScreen, 'Scenarios'],
    ['OA', OaScreen, /./],
    ['Quant', QuantScreen, 'Games'],
    ['Search', SearchScreen, /Searches lessons/],
    ['Stories', StoriesScreen, /./],
    ['Log', LogScreen, 'Which problem?'],
    ['Interview', InterviewScreen, 'How long?'],
  ] as const)('%s opens', async (_name, Component, text) => {
    await render(<Component />);
    expect((await screen.findAllByText(text)).length).toBeGreaterThan(0);
  });
});

describe('damaged data', () => {
  const file = (tables: object, version = BACKUP_VERSION) => JSON.stringify({ version, created_at: 'x', tables });
  it.each([
    ['cut off', '{"version":2,"tables":{"Attempt":[{'],
    ['empty', ''],
    ['a list', '[]'],
    ['rows that are not rows', file({ Attempt: [3] })],
    ['a broken JSON column', file({ Story: [{ id: 'a', title: 'x', themes: '{', updated_at: 'x' }] })],
    ['a date that is none', file({ InterviewPlan: [{ id: 1, preset: 'swe', date: 'soon', minutes_per_day: 30, created_at: 'x' }] })],
  ])('refuses a backup that is %s', (_name, text) => expect(() => parseBackupFile(text)).toThrow());
  it('refuses a backup from a newer version, and says so', () =>
    expect(() => parseBackupFile(file({ Attempt: [] }, BACKUP_VERSION + 1))).toThrow(/newer app version/));
  it('starts a lesson again when its saved place cannot be read', async () => {
    const lesson = getTracks()[0].units[0].lessons[0];
    const db = await getDb();
    await db.runAsync("INSERT INTO LessonProgress (lesson_id, track, status, state, updated_at) VALUES (?, 'dsa', 'in_progress', '{\"index\":', 'x')", lesson.id);
    __setParams({ id: lesson.id });
    await render(<LessonScreen />);
    expect(await screen.findByLabelText(/^Practice: /)).toBeTruthy();
  });
});

describe('time', () => {
  it('a flight west does not break the streak or count a day twice', () => {
    // Finished on the 25th in Tokyo, then landed in Seattle on the 24th.
    expect(computeStreak(['2026-12-25', '2026-12-24', '2026-12-23'], '2026-12-24').days).toBe(2);
    expect(computeStreak(['2026-12-25', '2026-12-24', '2026-12-23'], '2026-12-25').days).toBe(3);
  });
  it('a flight over the date line that skips a day uses a freeze', () => {
    expect(computeStreak(['2026-07-03', '2026-07-01'], '2026-07-03')).toMatchObject({ days: 2, frozen: ['2026-07-02'] });
  });
  it('sets a week of reminders at the same clock time across a clock change', () => {
    // Clocks change in New York on March 8 and November 1, 2026.
    for (const now of [new Date(2026, 2, 5, 12), new Date(2026, 9, 29, 12), new Date(2026, 11, 29, 12)]) {
      const dates = fireDates(19, 30, false, now);
      expect(dates).toHaveLength(REMINDER_DAYS);
      expect(dates.map((d) => `${d.getHours()}:${d.getMinutes()}`)).toEqual(Array(REMINDER_DAYS).fill('19:30'));
      expect(dates.map((d) => localDateString(d))).toEqual(dates.map((_, i) => addDays(localDateString(now), i)));
    }
  });
  it('leaves today out once it is counted', () => {
    expect(localDateString(fireDates(19, 0, true, new Date(2026, 11, 31, 12))[0])).toBe('2027-01-01');
  });
  it('reviews the week and plans across New Year', () => {
    const activity = ['2026-12-28', '2027-01-01'].map((date, i) => ({ id: String(i), date, kind: 'lesson' as const, track: 'dsa', ref_id: 'x', seconds: 600 }));
    expect(weeklyReview({ activity, attempts: [], answers: [], reviews: [] }, '2027-01-02').current).toMatchObject({ daysActive: 2, minutes: 20 });
    const plan = buildPlan({ preset: 'swe', date: '2027-01-20', minutesPerDay: 30 }, getTracks(), new Map(), '2026-12-29');
    expect(plan.daysLeft).toBe(22);
    for (let i = 1; i < plan.weeks.length; i++) expect(plan.weeks[i].start).toBe(addDays(plan.weeks[i - 1].end, 1));
  });
  it('Home moves to the new day when the app comes back in the morning', async () => {
    const listeners: ((s: string) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, l: (s: string) => void) => {
      listeners.push(l);
      return { remove: () => {} };
    }) as never);
    jest.useFakeTimers({ now: new Date(2026, 11, 31, 22), doNotFake: ['setImmediate', 'setTimeout', 'setInterval', 'nextTick', 'queueMicrotask', 'performance'] });
    await logActivity({ kind: 'lesson', track: 'dsa', ref_id: 'x', seconds: 60 });
    await render(<HomeScreen />);
    expect(await screen.findByText(/Today is counted/)).toBeTruthy();
    jest.setSystemTime(new Date(2027, 0, 1, 8));
    await act(async () => listeners.forEach((l) => l('active')));
    expect(await screen.findByText(/Finish one lesson/)).toBeTruthy();
  });
});

describe('double taps', () => {
  it('a lesson answer and the finish count once', async () => {
    const meta = getTracks()[0].units[0].lessons[0];
    const lesson = getLesson(meta.id)!;
    __setParams({ id: lesson.id });
    await render(<LessonScreen />);
    await doubleTap(/^Practice: /);
    for (const ex of lesson.exercises) {
      if (ex.kind !== 'multiple-choice') throw new Error('pick a lesson with multiple choice only');
      const option = await screen.findByText(ex.options[ex.answer].replace(/[`*]/g, ''));
      await act(async () => {
        fireEvent.press(option);
        fireEvent.press(option);
      });
      await doubleTap(/^(Next question|Finish)$/);
    }
    expect(await screen.findByText('Lesson complete')).toBeTruthy();
    await waitFor(async () => expect((await getProgressMap()).get(lesson.id)?.completions).toBe(1));
    expect(await getExerciseAttempts()).toHaveLength(lesson.exercises.length);
    expect(await getActivity()).toHaveLength(1);
  });
  it('a review answer counts once', async () => {
    const lesson = getLesson(getTracks()[0].units[0].lessons[0].id)!;
    const ex = lesson.exercises[0];
    if (ex.kind !== 'multiple-choice') throw new Error('needs multiple choice');
    await addReviewItem({ item_id: ex.id, kind: 'exercise', track: 'dsa', source_id: lesson.id }, '2026-01-01');
    await render(<ReviewScreen />);
    const option = await screen.findByText(ex.options[ex.answer].replace(/[`*]/g, ''));
    await act(async () => {
      fireEvent.press(option);
      fireEvent.press(option);
    });
    await doubleTap('Finish');
    expect(await screen.findByText('1/1')).toBeTruthy();
    expect(await getExerciseAttempts()).toHaveLength(1);
    await waitFor(async () => expect(await getActivity()).toHaveLength(1));
  });
  it('a round is saved once', async () => {
    __setParams({ id: 'probability' });
    await render(<RoundScreen />);
    await doubleTap('Start');
    await doubleTap('End the round');
    await waitFor(async () => expect(await getDrills('round')).toHaveLength(1));
    expect(await getActivity()).toHaveLength(1);
  });
  it('a result code, a story and a logged problem are saved once', async () => {
    await render(<OaCodeScreen />);
    await fireEvent.changeText(await screen.findByLabelText('Result code'), encodeResult({ project: 1, lang: 'java', levelsPassed: 2, score: 400, minutes: 80, date: '2026-01-05' }));
    await doubleTap('Record session');
    await waitFor(async () => expect(await getOaSessions()).toHaveLength(1));
    expect(await screen.findByText('Session recorded')).toBeTruthy();

    __setParams({ id: 'new' });
    await render(<StoryScreen />);
    await fireEvent.changeText(await screen.findByLabelText(/^Headline/), 'Mine');
    await doubleTap('Save story');
    await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
    expect(await getStories()).toHaveLength(1);

    await render(<LogScreen />);
    await fireEvent.changeText(await screen.findByLabelText(/^Find a problem/), 'two sum');
    await fireEvent.press(await screen.findByLabelText(/^1\. Two Sum, Easy/));
    await fireEvent.press(await screen.findByLabelText(/^Optimal/));
    await doubleTap('Save attempt');
    await waitFor(async () => expect(await getAllAttempts()).toHaveLength(1));
  });
  it('a row opens its screen once', async () => {
    await render(<PracticeScreen />);
    await doubleTap(/^Mock interview/);
    expect(router.push).toHaveBeenCalledTimes(1);
  });
});
