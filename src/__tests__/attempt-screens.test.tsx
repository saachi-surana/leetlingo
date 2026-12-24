import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import InterviewScreen from '@/app/interview';
import LogScreen from '@/app/log';
import { getAllAttempts } from '@/db/attempts';
import { resetDbForTests } from '@/db/schema';
import { getDeviceState, setDeviceState } from '@/db/sessions';
import { slugFromInput } from '@/lib/leetcode';
import { getDueResurfaceItems } from '@/lib/spacedRepetition';

beforeEach(() => resetDbForTests());
const press = async (label: string | RegExp) => fireEvent.press(await screen.findByLabelText(label));
const find = async (text: string) => fireEvent.changeText(await screen.findByLabelText('Find a problem by name, number or link'), text);

it('reads links, slugs and titles', () => {
  const same = ['https://leetcode.com/problems/two-sum/', 'leetcode.com/problems/two-sum/description/?envType=x', 'https://leetcode.com/contest/weekly-1/problems/two-sum', 'Two Sum', ' two-sum ', 'two_sum'];
  for (const s of same) expect(slugFromInput(s)).toBe('two-sum');
  expect(slugFromInput('Pow(x, n)')).toBe('powx-n');
  expect(slugFromInput('  ?! ')).toBe('');
});

it('logs a listed problem with its own topics, and queues it for review', async () => {
  await render(<LogScreen />);
  await find('https://leetcode.com/problems/coin-change/');
  await press(/^322\. Coin Change/);
  await press(/^Needed hints/);
  await fireEvent.changeText(screen.getByLabelText('Minutes spent, optional'), '25 min');
  await press('Save attempt');
  await waitFor(async () => expect(await getAllAttempts()).toHaveLength(1));
  expect((await getAllAttempts())[0]).toMatchObject({ problem_slug: 'coin-change', difficulty: 'Medium', time_spent_sec: 1500, hints_used: 1, source: 'manual' });
  expect((await getAllAttempts())[0].tags).toContain('Dynamic Programming');
  expect(await getDueResurfaceItems('2100-01-01')).toHaveLength(1);
});

it('accepts a problem that is not in the list', async () => {
  await render(<LogScreen />);
  await find('Some Brand New Problem');
  await press(/^Use “Some Brand New Problem”/);
  await press('Hard');
  await press('DP');
  await press(/^Solved/);
  await press('Save attempt');
  await waitFor(async () => expect(await getAllAttempts()).toMatchObject([{ problem_slug: 'some-brand-new-problem', difficulty: 'Hard', tags: ['Dynamic Programming'] }]));
});

it('an interview survives closing the app, and records the time used', async () => {
  const first = await render(<InterviewScreen />);
  await find('two sum');
  await press(/^1\. Two Sum/);
  await press('15 min');
  await press('Start the clock');
  expect(await screen.findByLabelText(/^1[45]:\d\d left$/)).toBeTruthy();
  await first.unmount();

  // Ten minutes later.
  await setDeviceState('interview-clock', (await getDeviceState<number>('interview-clock'))! - 600_000);
  await render(<InterviewScreen />);
  expect(await screen.findByText('Two Sum')).toBeTruthy();
  expect(screen.getByText(/A hint is fair now/)).toBeTruthy();
  await press('I am done');
  await press(/^Optimal/);
  await waitFor(async () => expect(await getAllAttempts()).toHaveLength(1));
  const used = (await getAllAttempts())[0].time_spent_sec;
  expect(used).toBeGreaterThanOrEqual(600);
  expect(used).toBeLessThan(630);
  await waitFor(async () => expect(await getDeviceState('interview-session')).toBeNull());
  await act(async () => {});
});

it('time after the limit counts for at most an hour', async () => {
  await setDeviceState('interview-session', { problem: { slug: 'x', title: 'X', tags: [], difficulty: 'Easy', known: true }, minutes: 30, used: null });
  await setDeviceState('interview-clock', Date.now() - 48 * 3600_000);
  await render(<InterviewScreen />);
  await press('I am done');
  expect(await screen.findByText(/^1:30:00 of 30 minutes used/)).toBeTruthy();
});
