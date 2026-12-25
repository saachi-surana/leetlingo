// The way back from the plan to Home, with the real router and tab bar.

import { router, Stack, usePathname } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Text } from 'react-native';

import PlanScreen from '@/app/plan';
import AppTabs from '@/components/app-tabs';
import { savePlan } from '@/db/plan';
import { resetDbForTests } from '@/db/schema';
import { addDays } from '@/lib/spacedRepetition';

jest.unmock('expo-router');
beforeEach(() => resetDbForTests());
afterEach(() => jest.useRealTimers());

const page = (name: string) =>
  function Page() {
    return <Text>{name}</Text>;
  };
function Layout() {
  return (
    <>
      <Text testID="path">{usePathname()}</Text>
      <Stack />
    </>
  );
}

it('opening LeetCode from the plan returns to the one tab bar, instead of adding a second', async () => {
  // A Monday: a week that starts on Sunday has no practice left to open.
  jest.useFakeTimers({ now: new Date(2026, 11, 21, 12), doNotFake: ['setImmediate', 'setTimeout', 'setInterval', 'nextTick', 'queueMicrotask', 'performance'] });
  await savePlan({ preset: 'swe', company: null, date: addDays('2026-12-21', 40), minutes_per_day: 60 });
  const tabs = Object.fromEntries(['index', 'learn', 'practice', 'insights', 'settings'].map((t) => [`(tabs)/${t}`, page(t)]));
  await renderRouter({ _layout: Layout, '(tabs)/_layout': AppTabs, ...tabs, plan: PlanScreen }, { initialUrl: '/' });
  await act(async () => router.navigate('/practice' as '/'));
  await act(async () => router.push('/plan' as '/'));
  await fireEvent.press(await screen.findByLabelText(/^LeetCode problems, 0 done since/));
  await waitFor(() => expect(screen.getByTestId('path').props.children).toBe('/'));
  expect(router.canGoBack()).toBe(false);
});
