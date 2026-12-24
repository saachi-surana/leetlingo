// The header and the back swipe changed in SDK 58, and only an iPhone shows it.

import { render } from '@testing-library/react-native';
import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

import RootLayout from '@/app/_layout';

type Page = { name: string; options?: Record<string, unknown> };
const mockPages: Page[] = [];
jest.mock('@/notifications/schedule', () => ({ showAlertsInForeground: jest.fn() }));
jest.mock('expo-router', () => {
  const Through = ({ children }: { children: unknown }) => children;
  const Screen = (page: Page) => {
    mockPages.push(page);
    return null;
  };
  return { DarkTheme: { colors: {} }, DefaultTheme: { colors: {} }, ThemeProvider: Through, Stack: Object.assign(Through, { Screen }) };
});

const APP = join(__dirname, '../app');
const routes = readdirSync(APP, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && !f.name.startsWith('_'))
  .map((f) => relative(APP, join(f.parentPath, f.name)).replace(/\.tsx$/, ''))
  .filter((r) => !r.startsWith('(tabs)') && !r.startsWith('onboarding'));

it('every pushed page has a solid header, and goes back from the left edge only', async () => {
  await render(<RootLayout />);
  const pushed = mockPages.filter((p) => p.options?.headerShown);
  expect([...new Set(pushed.map((p) => p.name))].sort()).toEqual(routes.sort());
  for (const p of pushed) expect(p.options).toMatchObject({ headerTransparent: false, fullScreenGestureEnabled: false });
});
