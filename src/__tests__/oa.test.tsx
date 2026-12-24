import { fireEvent, render, screen } from '@testing-library/react-native';

import CodeScreen from '@/app/oa/code';
import OaScreen from '@/app/oa/index';
import OaProjectScreen from '@/app/oa/[id]';
import { getOaProjects } from '@/content/oa';
import { getActivity } from '@/db/activity';
import { resetDbForTests } from '@/db/schema';
import { getDeviceState, getOaSessions, recordResultCode, setDeviceState } from '@/db/sessions';
import { formatClock } from '@/hooks/use-countdown';
import { encodeResult } from '@/lib/resultCode';

const { __setParams } = jest.requireMock('expo-router');
beforeEach(() => resetDbForTests());
const code = (over = {}) => encodeResult({ project: 1, lang: 'java', levelsPassed: 2, score: 400, minutes: 80, date: '2026-01-05', ...over });

it('gives every project a unique number and a spec per level', () => {
  const projects = getOaProjects();
  expect(new Set(projects.map((p) => p.number)).size).toBe(projects.length);
  for (const p of projects) for (const l of p.levels) expect(l.spec.length).toBeGreaterThan(80);
});

it('records a code once, on the day of the session', async () => {
  expect(await recordResultCode(code())).toMatchObject({ ok: true, session: { project_id: 'ledger', duration_sec: 4800 } });
  expect(await recordResultCode(code().toLowerCase())).toEqual({ ok: false, reason: 'duplicate' });
  expect(await recordResultCode('nonsense')).toEqual({ ok: false, reason: 'invalid' });
  expect(await recordResultCode(code({ project: 500 }))).toEqual({ ok: false, reason: 'unknown-project' });
  expect(await getOaSessions()).toHaveLength(1);
  expect(await getActivity()).toMatchObject([{ kind: 'oa', date: '2026-01-05' }]);
});

it('does not count a session with no level passed toward the streak', async () => {
  await recordResultCode(code({ levelsPassed: 0, score: 50 }));
  expect(await getOaSessions()).toHaveLength(1);
  expect(await getActivity()).toEqual([]);
});

it('previews, saves and confirms a typed code', async () => {
  await render(<CodeScreen />);
  const input = await screen.findByLabelText('Result code');
  await fireEvent.changeText(input, 'AAAA-AAAA-AAAA');
  expect(await screen.findByText(/has a typo/)).toBeTruthy();
  await fireEvent.changeText(input, code());
  expect(await screen.findByText(/Shared ledger, 2026-01-05: 2 of 4 passed/)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Record session'));
  expect(await screen.findByText('Session recorded')).toBeTruthy();
});

it('lists projects with the best score, and reveals levels one at a time', async () => {
  await recordResultCode(code());
  await render(<OaScreen />);
  expect(await screen.findByText('Best 400')).toBeTruthy();
  __setParams({ id: 'ledger' });
  await render(<OaProjectScreen />);
  expect(await screen.findByText('Level 1: Accounts and movements')).toBeTruthy();
  expect(screen.queryByText('Level 2: Reports')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Show level 2'));
  expect(await screen.findByText('Level 2: Reports')).toBeTruthy();
});

it('keeps a running timer after the app closes', async () => {
  await setDeviceState('oa-ledger', Date.now() + 65_000);
  __setParams({ id: 'ledger' });
  await render(<OaProjectScreen />);
  expect(await screen.findByLabelText(/^1:0\d left$/)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Stop'));
  expect(await screen.findByLabelText('90 minute timer')).toBeTruthy();
  expect(await getDeviceState('oa-ledger')).toBeNull();
});

it('formats clocks', () => expect([5400, 75, 0, -75].map(formatClock)).toEqual(['1:30:00', '1:15', '0:00', '-1:15']));
