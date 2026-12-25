import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import LessonScreen from '@/app/lesson/[id]';
import * as content from '@/content';
import type { Exercise, Lesson } from '@/content';
import { getActivity } from '@/db/activity';
import { getProgressMap, getSkillStats, loadSession } from '@/db/lessons';
import { getAllReviewItems } from '@/db/review';
import { resetDbForTests } from '@/db/schema';

const { __setParams } = jest.requireMock('expo-router');
const base = { explanation: 'Because.' };
const exercises: Exercise[] = [
  { ...base, id: 'p-mc', kind: 'multiple-choice', prompt: 'Pick', options: ['Wrong one', 'Right one'], answer: 1 },
  { ...base, id: 'p-ms', kind: 'multi-select', prompt: 'Pick all', options: ['Yes A', 'No B', 'Yes C'], answers: [0, 2] },
  { ...base, id: 'p-num', kind: 'numeric', prompt: 'A sixth', answer: 1 / 6, tolerance: 0.001, hints: ['Think of a die'] },
  { ...base, id: 'p-ord', kind: 'order-steps', prompt: 'Order', steps: ['First', 'Second', 'Third'] },
  { ...base, id: 'p-bug', kind: 'find-the-bug', prompt: 'Find it', code: { lang: 'java', source: 'int a = 1;\nint b = a / 0;' }, bugLines: [2] },
  { ...base, id: 'p-sa', kind: 'short-answer', prompt: 'Explain', modelAnswer: 'A model.', checklist: ['A point'] },
  { ...base, id: 'p-fc', kind: 'flashcard', prompt: 'Front', back: 'The back' },
];
const lesson: Lesson = {
  id: 'player-test', track: 'quant', unit: 'u', order: 1, title: 'Test', minutes: 3, version: 1, prerequisites: [], body: 'Read me first.', exercises,
};

beforeEach(() => {
  resetDbForTests();
  __setParams({ id: lesson.id });
  jest.spyOn(content, 'getLesson').mockImplementation((id) => (id === lesson.id ? lesson : undefined));
});
afterEach(() => jest.restoreAllMocks());

const press = async (name: string | RegExp) => fireEvent.press(await screen.findByLabelText(name));

it('plays every kind of exercise through to a saved, completed lesson', async () => {
  await render(<LessonScreen />);
  expect(await screen.findByText('Read me first.')).toBeTruthy();
  await press(/^Practice/);

  await press('Right one');
  expect(await screen.findByText('Correct')).toBeTruthy();
  await press('Next question');

  await press('Yes A');
  await press('Yes C');
  await press('Check');
  expect(await screen.findByText('Correct')).toBeTruthy();
  await press('Next question');

  await press('Show a hint');
  expect(await screen.findByText('Think of a die')).toBeTruthy();
  await fireEvent.changeText(await screen.findByLabelText('Your answer'), '1/6');
  await press('Check');
  expect(await screen.findByText('Correct')).toBeTruthy();
  await press('Next question');

  for (const s of ['First', 'Second', 'Third']) await press(new RegExp(`^${s}`));
  await press('Check');
  expect(await screen.findByText('Correct')).toBeTruthy();
  await press('Next question');

  await press(/^Line 2/);
  await press('Check marked lines');
  expect(await screen.findByText('The bug is on line 2.')).toBeTruthy();
  await press('Next question');

  await press('Compare with a model answer');
  expect(await screen.findByText('A model.')).toBeTruthy();
  await press('Missed it');
  await press('Next question');

  await press('Show the answer');
  await press('Got it');
  await press('Finish');

  expect(await screen.findByText('Lesson complete')).toBeTruthy();
  expect(screen.getByText('6/7')).toBeTruthy();
  await waitFor(async () => expect(await getActivity()).toHaveLength(1));
  expect((await getProgressMap()).get(lesson.id)).toMatchObject({ status: 'completed', completions: 1 });
  expect((await getAllReviewItems()).map((r) => r.item_id)).toEqual(['p-sa']);
  expect((await getSkillStats())[0].answered).toBe(7);
});

it('comes back to the same question, with the answer kept, after closing', async () => {
  const first = await render(<LessonScreen />);
  await press(/^Practice/);
  await press('Wrong one');
  expect(await screen.findByText('Not quite')).toBeTruthy();
  await waitFor(async () => expect((await loadSession(lesson.id))?.results['p-mc']).toBeTruthy());
  await first.unmount();

  await render(<LessonScreen />);
  expect(await screen.findByText('Not quite')).toBeTruthy();
  expect(screen.getByText('Question 1 of 7')).toBeTruthy();
  await press('Next question');
  expect(await screen.findByText('Pick all')).toBeTruthy();
});

it('explains a missing lesson instead of crashing', async () => {
  __setParams({ id: 'gone' });
  await render(<LessonScreen />);
  expect(screen.getByText('Lesson not found')).toBeTruthy();
});
