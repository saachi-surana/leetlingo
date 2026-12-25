import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import StartStep from '@/app/onboarding/index';
import { getLesson, getTrack, getTracks } from '@/content';
import { getConfig, setConfig } from '@/db/config';
import { getProgressMap, type LessonProgress } from '@/db/lessons';
import { resetDbForTests } from '@/db/schema';
import { openProblem } from '@/lib/openProblem';
import { firstLesson, STARTS } from '@/lib/firstSteps';
import { finishAndCompare } from '@/lib/lessonOutcome';
import { whyLesson, whyPick } from '@/lib/why';

jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(async () => ({ type: 'cancel' })) }));
jest.mock('@/lib/sync', () => ({ syncFromWorker: jest.fn(async () => ({})) }));
const { router } = jest.requireMock('expo-router');
beforeEach(() => {
  resetDbForTests();
  jest.clearAllMocks();
});

it('one tap after opening the app, the first lesson is on screen', async () => {
  await render(<StartStep />);
  await fireEvent.press(await screen.findByLabelText('Start'));
  await waitFor(() => expect(router.push).toHaveBeenCalledWith({ pathname: '/lesson/[id]', params: { id: 'pat-read-constraints' } }));
  expect(router.dismissTo).toHaveBeenCalledWith('/');
  expect(await getConfig()).toMatchObject({ onboarding_complete: true, daily_goal_minutes: 10, active_tracks: STARTS[0].tracks });
});

it('running setup again changes the tracks and does not open a lesson', async () => {
  await setConfig({ onboarding_complete: true });
  await render(<StartStep />);
  await fireEvent.press(await screen.findByLabelText('Quant trading'));
  await fireEvent.press(screen.getByLabelText('Start'));
  await waitFor(() => expect(router.dismissTo).toHaveBeenCalled());
  expect(router.push).not.toHaveBeenCalled();
  expect((await getConfig())?.active_tracks).toEqual(['quant', 'dsa', 'cpp']);
});

it('running setup again keeps the choices that were not touched', async () => {
  await setConfig({ onboarding_complete: true, active_tracks: ['quant'], daily_goal_minutes: 30 });
  await render(<StartStep />);
  await screen.findByText(/You chose your own tracks/);
  await fireEvent.press(screen.getByLabelText('More choices'));
  await waitFor(() => expect(router.push).toHaveBeenCalledWith('/onboarding/company'));
  expect(await getConfig()).toMatchObject({ active_tracks: ['quant'], daily_goal_minutes: 30 });
});

it('every start names real tracks and a lesson that is open from the beginning', () => {
  for (const s of STARTS) {
    for (const t of s.tracks ?? []) expect(getTrack(t)).toBeTruthy();
    expect(firstLesson(s, new Map(), getTrack)).toBe(s.lesson);
  }
});

it('tells what finishing a lesson changed', async () => {
  const lesson = getLesson('quant-count-multiply')!;
  const first = await finishAndCompare(lesson, 1, 60, '2026-05-01');
  expect(first).toMatchObject({ streak: 1, countedToday: true, unitDone: null, offerReminder: true });
  expect(first.opened.length).toBeGreaterThan(0);
  expect(first.next?.id).not.toBe(lesson.id);
  const again = await finishAndCompare(lesson, 1, 60, '2026-05-01');
  expect(again).toMatchObject({ streak: 1, countedToday: false, opened: [], unitDone: null });

  const unit = getTrack('quant')!.units[0];
  let last = again;
  for (const l of unit.lessons.slice(1)) last = await finishAndCompare(getLesson(l.id)!, 1, 60, '2026-05-02');
  expect(last).toMatchObject({ unitDone: unit.title, streak: 2, offerReminder: false });
});

it('gives a reason for everything in Today', async () => {
  const track = getTracks()[0];
  const lesson = track.units[0].lessons[0];
  const none: ReadonlyMap<string, LessonProgress> = await getProgressMap();
  expect(whyLesson({ track, lesson, resuming: true, planned: true }, none)).toMatch(/part way/);
  expect(whyLesson({ track, lesson, resuming: false, planned: true }, none)).toMatch(/interview plan/);
  expect(whyLesson({ track, lesson, resuming: false, planned: false }, none)).toMatch(/start of a track/);
  const builds = track.units.flatMap((u) => u.lessons).find((l) => l.prerequisites.length > 0)!;
  const done = new Map([[builds.prerequisites[0], { status: 'completed' } as LessonProgress]]);
  expect(whyLesson({ track, lesson: builds, resuming: false, planned: false }, done)).toMatch(/^Builds on “/);
  const pick = { tags: ['Array', 'Dynamic Programming'], difficulty: 'Medium' };
  expect(whyPick({ ...pick, reason: 'resurface' }, {}, () => null)).toMatch(/needed help/);
  expect(whyPick({ ...pick, reason: 'weakness' }, { 'Dynamic Programming': 0.7 }, () => 'DP')).toBe('DP is one of your weak topics.');
  expect(whyPick({ ...pick, reason: 'weakness' }, { Array: 0.5 }, () => null)).toBe('A new Medium problem at your level.');
});

it('looks for a new solve when the problem page is closed', async () => {
  const { openBrowserAsync } = jest.requireMock('expo-web-browser');
  const { syncFromWorker } = jest.requireMock('@/lib/sync');
  let close = () => {};
  openBrowserAsync.mockReturnValueOnce(new Promise<void>((r) => (close = r)));
  const opened = openProblem('two-sum');
  expect(openBrowserAsync).toHaveBeenCalledWith('https://leetcode.com/problems/two-sum/');
  expect(syncFromWorker).not.toHaveBeenCalled();
  close();
  await opened;
  expect(syncFromWorker).toHaveBeenCalledTimes(1);
  openBrowserAsync.mockRejectedValueOnce(new Error('no browser'));
  await openProblem('two-sum');
});
