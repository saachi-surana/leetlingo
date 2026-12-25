// Leaving an unsaved story or a running round, with the real router.

import { router, Stack, usePathname } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert, Text } from 'react-native';

import RoundScreen from '@/app/round';
import StoryScreen from '@/app/stories/[id]';
import { resetDbForTests } from '@/db/schema';
import { getStories } from '@/db/stories';
import { MOCKS } from '@/lib/rounds';

jest.unmock('expo-router');

const press = async (label: string | RegExp) => fireEvent.press(await screen.findByLabelText(label));
let alert: jest.SpyInstance;

const path = () => screen.getByTestId('path').props.children;

function Layout() {
  return (
    <>
      <Text testID="path">{usePathname()}</Text>
      <Stack />
    </>
  );
}

async function open(url: string) {
  await renderRouter({ _layout: Layout, index: () => <Text>The screen below</Text>, 'stories/[id]': StoryScreen, round: RoundScreen }, { initialUrl: '/' });
  await go(url);
}
const go = (url: string) => act(async () => router.push(url as '/'));
const goBack = () => act(async () => router.back());
const choose = (i: number) => act(async () => alert.mock.calls.at(-1)![2][i].onPress?.());

beforeEach(() => {
  resetDbForTests();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

it('asks before dropping a typed story, and not when nothing was typed', async () => {
  await open('/stories/new');
  await fireEvent.changeText(await screen.findByLabelText(/^Headline/), 'Long story');
  await goBack();
  expect(alert).toHaveBeenCalledWith('Discard changes?', expect.anything(), expect.anything());
  await choose(0);
  expect(path()).toBe('/stories/new');
  expect(screen.getByDisplayValue('Long story')).toBeTruthy();
  await goBack();
  await choose(1);
  expect(path()).toBe('/');

  alert.mockClear();
  await go('/stories/new');
  await goBack();
  expect(path()).toBe('/');
  expect(alert).not.toHaveBeenCalled();
});

it('saving and deleting a changed story leave without a question', async () => {
  await open('/stories/new');
  await fireEvent.changeText(await screen.findByLabelText(/^Headline/), 'Kept');
  await press('Save story');
  await waitFor(() => expect(path()).toBe('/'));
  expect(alert).not.toHaveBeenCalled();

  const [{ id }] = await getStories();
  await go(`/stories/${id}`);
  await fireEvent.changeText(await screen.findByLabelText(/^Headline/), 'Changed');
  await press('Delete story');
  await choose(1);
  await waitFor(() => expect(path()).toBe('/'));
  expect(alert).toHaveBeenCalledTimes(1); // only "Delete this story?"
  expect(await getStories()).toEqual([]);
});

it('asks before leaving a running round, but not before the start or after the end', async () => {
  const round = `/round?id=${MOCKS[0].id}`;
  await open(round);
  await goBack();
  expect(path()).toBe('/');
  expect(alert).not.toHaveBeenCalled();

  await go(round);
  await press('Start');
  await goBack();
  expect(path()).toBe('/round');
  expect(alert).toHaveBeenCalledTimes(1);
  for (let i = 0; i < MOCKS[0].sections.length; i++) {
    if (i > 0) await press('Start this part');
    await press(i + 1 < MOCKS[0].sections.length ? 'End this part' : 'End the round');
  }
  await screen.findByLabelText('New round');
  await goBack();
  expect(path()).toBe('/');
  expect(alert).toHaveBeenCalledTimes(1);
});
