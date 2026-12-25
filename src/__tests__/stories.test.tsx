import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import StoryScreen from '@/app/stories/[id]';
import StoriesScreen from '@/app/stories/index';
import StoryPractice from '@/app/stories/practice';
import { getActivity } from '@/db/activity';
import { resetDbForTests } from '@/db/schema';
import { getStories, saveStory } from '@/db/stories';
import { buildSnapshot, applySnapshot } from '@/lib/backup';
import { pickQuestion, QUESTIONS, THEMES } from '@/lib/behavioral';
import { seededRandom } from '@/lib/shuffle';

// Needs a real navigator; leave-guard.test.tsx covers it.
jest.mock('@/hooks/use-confirm-leave', () => ({ useConfirmLeave: () => () => jest.requireMock('expo-router').router.back() }));
const { __setParams } = jest.requireMock('expo-router');
beforeEach(() => resetDbForTests());
afterEach(() => jest.restoreAllMocks());
const press = async (label: string | RegExp) => fireEvent.press(await screen.findByLabelText(label));
const draft = { title: 'The import broke', problem: 'p', actions: 'a', result: 'r', learned: 'l', themes: ['pressure'] };

it('writes, lists and edits a story', async () => {
  __setParams({ id: 'new' });
  const editor = await render(<StoryScreen />);
  await fireEvent.changeText(screen.getByLabelText(/^Headline/), ' Nine days left ');
  await press('Pressure');
  await press('Save story');
  await waitFor(async () => expect(await getStories()).toMatchObject([{ title: 'Nine days left', themes: ['pressure'] }]));
  await editor.unmount();
  await render(<StoriesScreen />);
  expect(await screen.findByLabelText('Nine days left, Pressure')).toBeTruthy();
  expect(screen.getByText(/Nothing yet for: ownership, disagreement/)).toBeTruthy();
});

it('stories are part of the backup', async () => {
  await saveStory(draft);
  const snapshot = await buildSnapshot();
  resetDbForTests();
  expect(await getStories()).toEqual([]);
  await applySnapshot(JSON.parse(JSON.stringify(snapshot)));
  expect(await getStories()).toMatchObject([draft]);
});

it('questions cover every theme, and favor themes without stories', () => {
  for (const t of THEMES) expect(QUESTIONS.filter((q) => q.theme === t.id).length).toBeGreaterThanOrEqual(2);
  expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length);
  const rng = seededRandom(1);
  const many = new Map(THEMES.filter((t) => t.id !== 'failure').map((t) => [t.id as string, 5]));
  const picks = Array.from({ length: 500 }, () => pickQuestion(rng, 'fail-wrong', many));
  expect(picks.some((q) => q.id === 'fail-wrong')).toBe(false);
  // 2 failure questions at weight 1 against 15 others at 1/6: about 44%.
  const share = picks.filter((q) => q.theme === 'failure').length / picks.length;
  expect(share).toBeGreaterThan(0.36);
  expect(share).toBeLessThan(0.53);
});

it('times a spoken answer and counts it, but not a mistaken tap', async () => {
  let now = 1_800_000_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  await render(<StoryPractice />);
  await press('Start speaking');
  now += 3000;
  await press('I am done');
  expect(await screen.findByText(/That is short/)).toBeTruthy();
  expect(await getActivity()).toHaveLength(0);
  await press('Say it again, better');
  await press('Start speaking');
  now += 100_000;
  await press('I am done');
  expect(await screen.findByText(/You spoke for 1:40. A good length./)).toBeTruthy();
  await waitFor(async () => expect(await getActivity()).toMatchObject([{ kind: 'drill', track: 'behavioral', seconds: 100 }]));
});
