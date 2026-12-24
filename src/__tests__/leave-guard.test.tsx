// Leaving an unsaved story or a running round, in a real stack navigator.

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { createNativeStackNavigator } from 'expo-router/native-stack';
import { createNavigationContainerRef, NavigationContainer } from 'expo-router/react-navigation';
import { Alert, Text } from 'react-native';

import RoundScreen from '@/app/round';
import StoryScreen from '@/app/stories/[id]';
import { resetDbForTests } from '@/db/schema';
import { getStories } from '@/db/stories';
import { MOCKS } from '@/lib/rounds';

const { __setParams, router } = jest.requireMock('expo-router');
jest.requireMock('expo-router').useNavigation = jest.requireActual('expo-router/react-navigation').useNavigation;

const Stack = createNativeStackNavigator();
const Below = () => <Text>The screen below</Text>;
const press = async (label: string | RegExp) => fireEvent.press(await screen.findByLabelText(label));
let alert: jest.SpyInstance;
let nav: ReturnType<typeof createNavigationContainerRef>;

async function open(component: () => React.ReactNode) {
  nav = createNavigationContainerRef();
  router.back.mockImplementation(() => nav.goBack());
  await render(
    <NavigationContainer ref={nav}>
      <Stack.Navigator>
        <Stack.Screen name="below" component={Below} />
        <Stack.Screen name="top" component={component} />
      </Stack.Navigator>
    </NavigationContainer>,
  );
  await act(async () => nav.navigate('top' as never));
}
const goBack = () => act(async () => nav.goBack());
const at = () => nav.getCurrentRoute()?.name;
const choose = (i: number) => act(async () => alert.mock.calls.at(-1)![2][i].onPress?.());

beforeEach(() => {
  resetDbForTests();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

it('asks before dropping a typed story, and not when nothing was typed', async () => {
  __setParams({ id: 'new' });
  await open(StoryScreen);
  await fireEvent.changeText(await screen.findByLabelText(/^Headline/), 'Long story');
  await goBack();
  expect(alert).toHaveBeenCalledWith('Discard changes?', expect.anything(), expect.anything());
  await choose(0);
  expect(at()).toBe('top');
  expect(screen.getByDisplayValue('Long story')).toBeTruthy();
  await goBack();
  await choose(1);
  expect(at()).toBe('below');

  alert.mockClear();
  await act(async () => nav.navigate('top' as never));
  await goBack();
  expect(at()).toBe('below');
  expect(alert).not.toHaveBeenCalled();
});

it('saving and deleting a changed story leave without a question', async () => {
  __setParams({ id: 'new' });
  await open(StoryScreen);
  await fireEvent.changeText(await screen.findByLabelText(/^Headline/), 'Kept');
  await press('Save story');
  await waitFor(() => expect(at()).toBe('below'));
  expect(alert).not.toHaveBeenCalled();

  const [{ id }] = await getStories();
  __setParams({ id });
  await act(async () => nav.navigate('top' as never));
  await fireEvent.changeText(await screen.findByLabelText(/^Headline/), 'Changed');
  await press('Delete story');
  await choose(1);
  await waitFor(() => expect(at()).toBe('below'));
  expect(alert).toHaveBeenCalledTimes(1); // only "Delete this story?"
  expect(await getStories()).toEqual([]);
});

it('asks before leaving a running round, but not before the start or after the end', async () => {
  __setParams({ id: MOCKS[0].id });
  await open(RoundScreen);
  await goBack();
  expect(at()).toBe('below');
  expect(alert).not.toHaveBeenCalled();

  await act(async () => nav.navigate('top' as never));
  await press('Start');
  await goBack();
  expect(at()).toBe('top');
  expect(alert).toHaveBeenCalledTimes(1);
  for (let i = 0; i < MOCKS[0].sections.length; i++) {
    if (i > 0) await press('Start this part');
    await press(i + 1 < MOCKS[0].sections.length ? 'End this part' : 'End the round');
  }
  await screen.findByLabelText('New round');
  await goBack();
  expect(at()).toBe('below');
  expect(alert).toHaveBeenCalledTimes(1);
});
