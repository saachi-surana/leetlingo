import { render, screen } from '@testing-library/react-native';

import WeekScreen from '@/app/week';
import { getLesson } from '@/content';
import type { Activity } from '@/db/activity';
import type { ExerciseAttempt } from '@/db/lessons';
import { resetDbForTests } from '@/db/schema';
import { recordExerciseAnswer } from '@/lib/lessonProgress';
import { advice, weeklyReview } from '@/lib/weeklyReview';

beforeEach(() => resetDbForTests());
const act = (date: string, minutes: number) => ({ date, seconds: minutes * 60 }) as Activity;
const ans = (date: string, correct: boolean, skill = 'Joins', exercise_id = `${date}${Math.random()}`) =>
  ({ date, correct: correct ? 1 : 0, skill, track: 'sql', exercise_id, lesson_id: 'sql-joins' }) as ExerciseAttempt;
const none = { activity: [], attempts: [], answers: [], reviews: [] };
const WEDNESDAY = '2026-01-14';

it('compares the week so far with the same days of the week before', () => {
  const r = weeklyReview({ ...none, activity: [act('2026-01-12', 10), act('2026-01-14', 20), act('2026-01-05', 5), act('2026-01-09', 60), act('2026-01-04', 99)] }, WEDNESDAY);
  expect(r).toMatchObject({ start: '2026-01-12', current: { minutes: 30, finished: 2, daysActive: 2 }, previous: { minutes: 5, finished: 1 } });
});
it('counts Sunday as the end of its week', () => {
  expect(weeklyReview(none, '2026-01-18').start).toBe('2026-01-12');
  expect(weeklyReview(none, '2026-01-19').start).toBe('2026-01-19');
});
it('lists weak skills first, with their earlier level, and ignores tiny samples', () => {
  const answers = [...[1, 1, 1].map(() => ans('2026-01-06', true)), ans(WEDNESDAY, false), ans(WEDNESDAY, false), ans(WEDNESDAY, true), ...[1, 1, 1].map(() => ans(WEDNESDAY, true, 'NULL')), ans(WEDNESDAY, false, 'Indexes')];
  const r = weeklyReview({ ...none, answers, activity: [act(WEDNESDAY, 1)] }, WEDNESDAY);
  expect(r.skills).toMatchObject([{ skill: 'Joins', before: 1, answered: 3 }, { skill: 'NULL', accuracy: 1, before: null }]);
  expect(advice(r).join()).toMatch(/Work on Joins: 33%/);
});
it('drops a missed question once it has been answered correctly', () => {
  const answers = [ans('2026-01-12', false, 'Joins', 'a'), ans('2026-01-13', false, 'Joins', 'a'), ans('2026-01-12', false, 'Joins', 'b'), ans('2026-01-13', true, 'Joins', 'b')];
  expect(weeklyReview({ ...none, answers }, WEDNESDAY).open).toEqual([{ exercise_id: 'a', lesson_id: 'sql-joins', misses: 2 }]);
});
it('shows an empty week, and then a missed question', async () => {
  const { unmount } = await render(<WeekScreen />);
  expect(await screen.findByText(/Nothing finished yet this week/)).toBeTruthy();
  await unmount();
  const lesson = getLesson('sql-joins')!;
  await recordExerciseAnswer(lesson, lesson.exercises[0], false);
  await render(<WeekScreen />);
  expect(await screen.findByText('Still open')).toBeTruthy();
  expect(screen.getByLabelText(`${lesson.title}. Missed 1 time. Opens the lesson.`)).toBeTruthy();
});
