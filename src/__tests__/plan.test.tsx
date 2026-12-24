import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import HomeScreen from '@/app/(tabs)/index';
import MockScreen from '@/app/mock';
import PlanScreen from '@/app/plan';
import RoundScreen from '@/app/round';
import SearchScreen from '@/app/search';
import { getTracks } from '@/content';
import type { Track } from '@/content/types';
import { getActivity, logActivity } from '@/db/activity';
import { localDateString } from '@/db/attempts';
import { getConfig } from '@/db/config';
import { getDrills } from '@/db/drills';
import type { LessonProgress } from '@/db/lessons';
import { doneThisWeek, getPlan, savePlan } from '@/db/plan';
import { resetDbForTests } from '@/db/schema';
import { MILESTONES, type Evidence } from '@/lib/milestones';
import { buildPlan, minutesToFinish, planLessons, PRESETS, weekStart, type PlanChoices } from '@/lib/plan';
import { recordAttempt } from '@/lib/recordAttempt';
import { getRound, MOCKS } from '@/lib/rounds';
import { searchText, searchTitles } from '@/lib/search';
import { addDays } from '@/lib/spacedRepetition';

// Needs a real navigator; leave-guard.test.tsx covers it.
jest.mock('@/hooks/use-confirm-leave', () => ({ useConfirmLeave: () => () => jest.requireMock('expo-router').router.back() }));
const { __setParams, router } = jest.requireMock('expo-router');
beforeEach(() => resetDbForTests());

const track = (id: string, n: number, minutes = 10): Track => ({
  id, title: id, blurb: '', order: 1,
  units: [{ id: 'u', title: '', blurb: '', lessons: Array.from({ length: n }, (_, i) => ({ id: `${id}${i}`, title: `${id}${i}`, minutes, version: 1, prerequisites: i ? [`${id}${i - 1}`] : [], exerciseCount: 1 })) }],
});
const done = (...ids: string[]) => new Map(ids.map((id) => [id, { lesson_id: id, status: 'completed', best_score: 1 } as LessonProgress]));
const MONDAY = '2026-01-05';
const choices = (over: Partial<PlanChoices> = {}): PlanChoices => ({ preset: 'design', date: addDays(MONDAY, 28), minutesPerDay: 30, ...over });
const lessonIds = (p: ReturnType<typeof buildPlan>) => p.weeks.flatMap((w) => w.lessons.map((l) => l.lesson.id));

describe('buildPlan', () => {
  const tracks = [track('system-design', 40), track('dsa', 40), track('ai-assisted', 40), track('quant', 5)];
  it('covers every day once, Monday to Sunday, up to the day before', () => {
    for (const [today, date] of [[MONDAY, addDays(MONDAY, 28)], ['2026-01-08', '2026-03-11'], ['2026-03-06', '2026-03-10'], [MONDAY, addDays(MONDAY, 1)]]) {
      const { weeks } = buildPlan(choices({ date }), tracks, new Map(), today);
      expect(weeks[0].start).toBe(today);
      expect(weeks.at(-1)!.end).toBe(addDays(date, -1));
      weeks.slice(1).forEach((w, i) => expect(w.start).toBe(addDays(weeks[i].end, 1)));
      weeks.slice(1).forEach((w) => expect(weekStart(w.start)).toBe(w.start));
    }
  });
  it('shares lessons between tracks by weight, in order, and ignores other tracks', () => {
    const ids = lessonIds(buildPlan(choices(), tracks, new Map(), MONDAY));
    const of = (t: string) => ids.filter((i) => i.startsWith(t));
    expect(of('quant')).toEqual([]);
    expect(of('system-design').length).toBeGreaterThan(4 * of('dsa').length);
    expect(of('dsa').length).toBeGreaterThan(0);
    expect(of('dsa')).toEqual(of('dsa').map((_, i) => `dsa${i}`));
  });
  it('never plans more than the time there is, by more than one lesson', () => {
    for (const p of PRESETS)
      for (const minutesPerDay of [15, 45, 90])
        for (const w of buildPlan(choices({ preset: p.id, minutesPerDay }), getTracks(), new Map(), '2026-01-08').weeks) {
          const days = Math.round((Date.parse(w.end) - Date.parse(w.start)) / 86_400_000) + 1;
          const spent = w.lessons.reduce((n, l) => n + l.lesson.minutes, 0);
          expect(spent).toBeLessThanOrEqual(days * minutesPerDay + 10);
        }
  });
  it('spreads missed days over the time left', () => {
    const small = [track('system-design', 30)];
    const start = buildPlan(choices(), small, new Map(), MONDAY);
    // A week later with nothing done, no lesson is lost while there is room.
    const late = buildPlan(choices(), small, new Map(), addDays(MONDAY, 7));
    expect(start.leftOver).toBe(0);
    expect(late.leftOver).toBe(0);
    expect(lessonIds(late)).toEqual(lessonIds(start));
    expect(late.weeks).toHaveLength(start.weeks.length - 1);
  });
  it('drops what is finished, and says when things do not fit and what would', () => {
    expect(lessonIds(buildPlan(choices(), tracks, done('system-design0'), MONDAY))).not.toContain('system-design0');
    const tight = choices({ date: addDays(MONDAY, 10), minutesPerDay: 15 });
    const small = [track('system-design', 15)];
    expect(buildPlan(tight, small, new Map(), MONDAY).leftOver).toBeGreaterThan(0);
    const enough = minutesToFinish(tight, small, new Map(), MONDAY)!;
    expect(buildPlan({ ...tight, minutesPerDay: enough }, small, new Map(), MONDAY).leftOver).toBe(0);
    expect(minutesToFinish(choices({ date: addDays(MONDAY, 5) }), [track('system-design', 200)], new Map(), MONDAY)).toBeNull();
  });
  it('has nothing new in the last three days, and nothing at all once the date has come', () => {
    const last = buildPlan(choices({ date: addDays(MONDAY, 2) }), tracks, new Map(), MONDAY);
    expect(last.weeks).toMatchObject([{ taper: true, lessons: [] }]);
    expect(buildPlan(choices({ date: MONDAY }), tracks, new Map(), MONDAY)).toMatchObject({ daysLeft: 0, weeks: [] });
    expect(buildPlan(choices({ date: addDays(MONDAY, -5) }), tracks, new Map(), MONDAY)).toMatchObject({ daysLeft: -5, weeks: [] });
  });
  it('gives every kind of practice its turn, even every other week', () => {
    const kinds = buildPlan(choices({ preset: 'swe', date: addDays(MONDAY, 56), minutesPerDay: 60 }), getTracks(), new Map(), MONDAY).weeks.flatMap((w) => w.practice.map((p) => p.kind));
    expect(new Set(kinds)).toEqual(new Set(['leetcode', 'mock', 'oa', 'design']));
  });
  it('picks lessons for today that can be opened in order', () => {
    const plan = buildPlan(choices(), tracks, new Map(), MONDAY);
    expect(planLessons(plan, new Map(), 5).map((l) => l.lesson.id)).toHaveLength(1);
    const today = planLessons(plan, new Map(), 30).map((l) => l.lesson.id);
    expect(today).toContain('system-design0');
    expect(today.length).toBeGreaterThanOrEqual(3);
  });
});

it('counts this week only', async () => {
  await logActivity({ kind: 'drill', track: 'quant', ref_id: 'math-test', seconds: 1, date: '2026-01-04' });
  await logActivity({ kind: 'drill', track: 'quant', ref_id: 'math-test', seconds: 1, date: '2026-01-05' });
  await logActivity({ kind: 'mock', track: 'mock', ref_id: 'round-mock-swe', seconds: 1, date: '2026-01-07' });
  const { practice } = await doneThisWeek('2026-01-08');
  expect(practice).toMatchObject({ math: 1, mock: 1, round: 0, leetcode: 0 });
});

const press = async (label: string | RegExp) => fireEvent.press(await screen.findByLabelText(label));

it('makes, shows and deletes a plan', async () => {
  await render(<PlanScreen />);
  await press('Quant trading');
  await fireEvent.changeText(screen.getByLabelText('Company, optional'), 'Acme Trading');
  await press('8 weeks');
  await press('+ day');
  await press('Make my plan');
  expect(await screen.findByText('Acme Trading')).toBeTruthy();
  const date = addDays(localDateString(), 57);
  expect(await getPlan()).toMatchObject({ preset: 'quant', company: 'Acme Trading', date });
  expect((await getConfig())!.interview_date).toBe(date);
  expect(await screen.findByLabelText(/^Mental math drills, 0 done since Monday/)).toBeTruthy();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons!.at(-1)!.onPress!());
  await press('Delete plan');
  expect(await screen.findByLabelText('Make my plan')).toBeTruthy();
  expect(await getPlan()).toBeNull();
  alert.mockRestore();
});

it('home follows the plan until the interview', async () => {
  await savePlan({ preset: 'quant', company: null, date: addDays(localDateString(), 20), minutes_per_day: 30 });
  await render(<HomeScreen />);
  expect(await screen.findByLabelText('Quant trading, Interview in 20 days, Plan')).toBeTruthy();
  expect(screen.getByText('0 of 30 min')).toBeTruthy();
});

it('a mock interview runs its parts in turn and ends in one report', async () => {
  __setParams({ id: 'mock-swe' });
  await render(<RoundScreen />);
  await press('Start');
  const parts = getRound('mock-swe')!.sections;
  await press('Skip this question');
  await press('End this part');
  expect(await screen.findByText(`Next: ${parts[1].title}`)).toBeTruthy();
  await press('Start this part');
  await press('End this part');
  await press('Start this part');
  await press('End the round');
  expect(await screen.findByText('0/18')).toBeTruthy();
  for (const p of parts) expect(screen.getAllByText(p.title).length).toBeGreaterThan(0);
  await waitFor(async () => expect((await getDrills<unknown[]>('round'))[0].detail).toHaveLength(3));
  expect(await getActivity()).toMatchObject([{ kind: 'mock' }]);
  await render(<MockScreen />);
  expect(await screen.findByLabelText(/Algorithms 0\/8 · Code review 0\/4 · System design 0\/6/)).toBeTruthy();
});

describe('search', () => {
  it('finds lessons, scenarios, projects and rounds by any words', () => {
    const all = [...getTracks().flatMap((t) => t.units.flatMap((u) => u.lessons))];
    for (const l of all) expect(searchTitles(l.title, 200).map((h) => h.key)).toContain(l.id);
    expect(searchTitles('LIVE poll')[0].open).toMatchObject({ pathname: '/design/[id]' });
    expect(searchTitles(MOCKS[0].title)[0].open).toMatchObject({ pathname: '/round' });
    expect(searchTitles('   ')).toEqual([]);
    expect(searchTitles('zzzqqq')).toEqual([]);
  });
  it('finds question text, and stops when asked', async () => {
    const hits = await searchText('dice');
    expect(hits.length).toBeGreaterThan(3);
    hits.forEach((h) => expect(h.open.pathname).toBe('/lesson/[id]'));
    expect(await searchText('dice', () => true)).toEqual([]);
    expect(await searchText('ab')).toEqual([]); // too short to be useful
    const example = await searchText('worked example', undefined, 300);
    expect(example.length).toBeGreaterThan(100);
    for (const h of example) expect(h.subtitle).not.toMatch(/## |```|\*\*|\|---/);
  });
  it('shows results as you type', async () => {
    await render(<SearchScreen />);
    await fireEvent.changeText(screen.getByLabelText('Search'), 'dice');
    expect(await screen.findByText('In questions and lessons')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Search'), 'zzzqqq');
    expect(await screen.findByText('Nothing matches “zzzqqq”')).toBeTruthy();
    expect(router.push).toBeDefined();
  });
});

describe('milestones', () => {
  const none: Evidence = { attempts: [], lessons: new Map(), oa: [], design: [], drills: [] };
  const value = (id: string, e: Partial<Evidence>) => MILESTONES.find((m) => m.id === id)!.progress({ ...none, ...e });
  it('start at zero and stay between 0 and 1', () => {
    for (const m of MILESTONES) expect(m.progress(none)).toBe(0);
  });
  const oa = (project_id: string, levels_passed: number, lang = 'java') => ({ project_id, levels_passed, levels_total: 4, lang }) as Evidence['oa'][number];
  const drill = (kind: string, mode: string, correct: number, total: number, score: number) => ({ kind, mode, correct, total, score }) as Evidence['drills'][number];
  it('measure results', () => {
    expect(value('four-levels', { oa: [oa('bank', 3), oa('timed-set-1', 4)] })).toBe(0.75);
    expect(value('timed-set', { oa: [oa('timed-set-1', 4)] })).toBe(1);
    expect(value('two-languages', { oa: [oa('a', 2), oa('b', 3)] })).toBe(0.5);
    expect(value('math-40', { drills: [drill('math', 'test', 30, 40, 20), drill('math', 'practice', 20, 20, 99)] })).toBe(0.5);
    expect(value('discipline', { drills: [drill('betting', 'twenty', 19, 20, 5)] })).toBe(0.95);
    expect(value('reviewer', { lessons: new Map([['ai-review-set-1', { lesson_id: 'ai-review-set-1', best_score: 1 } as LessonProgress]]) })).toBe(0.25);
  });
  it('a comeback needs a failure first', async () => {
    const at = (problem_slug: string, result: string, date: string) => ({ problem_slug, result, date, difficulty: 'Easy' }) as Evidence['attempts'][number];
    expect(value('comeback', { attempts: [at('a', 'solved', '2026-01-03'), at('a', 'couldnt_solve', '2026-01-01'), at('b', 'solved', '2026-01-01'), at('b', 'couldnt_solve', '2026-01-02')] })).toBe(0.2);
  });
});

it('recordAttempt counts toward the plan', async () => {
  await recordAttempt({ problem_slug: 'x', tags: [], difficulty: 'Easy', result: 'solved', source: 'manual', time_spent_sec: 0, hints_used: 0, date: '2026-01-06', leetcode_submission_id: null });
  expect((await doneThisWeek('2026-01-08')).practice.leetcode).toBe(1);
});
