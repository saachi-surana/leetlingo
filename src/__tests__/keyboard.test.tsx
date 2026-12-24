// iOS scrolls a focused field above the keyboard only when the page adjusts its
// own insets. A page that is shrunk for its footer does not do that, so a field
// low on the page would stay hidden.

import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import SettingsScreen from '@/app/(tabs)/settings';
import LogScreen from '@/app/log';
import EstimateScreen from '@/app/quant/estimate';
import MarketScreen from '@/app/quant/market';
import StoryScreen from '@/app/stories/[id]';
import { resetDbForTests } from '@/db/schema';

jest.mock('@/hooks/use-confirm-leave', () => ({ useConfirmLeave: () => () => {} }));
const { __setParams } = jest.requireMock('expo-router');
beforeEach(() => resetDbForTests());

type Node = Awaited<ReturnType<typeof screen.findByLabelText>>;
const pageOf = (node: Node) => {
  let at: Node | null = node;
  while (at && at.props.automaticallyAdjustKeyboardInsets === undefined) at = at.parent as Node | null;
  return at;
};

it.each<[string, ReactElement, string | null, RegExp]>([
  ['a story', <StoryScreen key="s" />, null, /^What you do differently now/],
  ['settings', <SettingsScreen key="t" />, null, /^Worker access token/],
  ['the market game', <MarketScreen key="m" />, 'Start', /^Ask/],
  ['estimates', <EstimateScreen key="e" />, 'Start', /^High end/],
])('%s keeps its last field above the keyboard', async (_, page, begin, field) => {
  __setParams({ id: 'new' });
  await render(page);
  if (begin) await fireEvent.press(await screen.findByLabelText(begin));
  expect(pageOf(await screen.findByLabelText(field))?.props.automaticallyAdjustKeyboardInsets).toBe(true);
});

it('logging an attempt keeps the minutes above the keyboard, and Save on the page', async () => {
  await render(<LogScreen />);
  await fireEvent.changeText(await screen.findByLabelText(/^Find a problem/), 'two-sum');
  await fireEvent.press((await screen.findAllByLabelText(/Two Sum/))[0]);
  const page = pageOf(await screen.findByLabelText(/^Minutes spent/));
  expect(page?.props.automaticallyAdjustKeyboardInsets).toBe(true);
  expect(pageOf(screen.getByLabelText('Save attempt'))).toBe(page);
});
