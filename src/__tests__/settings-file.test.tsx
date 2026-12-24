import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import SettingsScreen from '@/app/(tabs)/settings';
import { resetDbForTests } from '@/db/schema';
import { getStories, saveStory } from '@/db/stories';

const mockFile = { text: null as string | null };
jest.mock('@/lib/backupFile', () => ({
  shareTextFile: jest.fn(async (_name: string, text: string) => void (mockFile.text = text)),
  pickTextFile: jest.fn(async () => mockFile.text),
}));
const press = async (label: string) => fireEvent.press(await screen.findByLabelText(label));
const story = { title: 'Mine', problem: '', actions: '', result: '', learned: '', themes: [] };

it('saves everything to a file and brings it back after a confirmation', async () => {
  resetDbForTests();
  await render(<SettingsScreen />);
  await press('Save to a file');
  expect(await screen.findByText('There is nothing to save yet.')).toBeTruthy();
  await saveStory(story);
  await press('Save to a file');
  expect(await screen.findByText('File created.')).toBeTruthy();
  expect(mockFile.text).toContain('"Mine"');

  await saveStory({ ...story, title: 'Later' });
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await press('Open a file');
  await waitFor(() => expect(alert).toHaveBeenCalled());
  expect(alert.mock.calls[0][1]).toMatch(/holds 1 record\./);
  expect(await getStories()).toHaveLength(2); // nothing changes before "Replace"
  alert.mock.calls[0][2]!.at(-1)!.onPress!();
  await waitFor(async () => expect((await getStories()).map((s) => s.title)).toEqual(['Mine']));

  mockFile.text = '{"holiday":"photos"}';
  await press('Open a file');
  expect(await screen.findByText('That is not a LeetLingo backup file.')).toBeTruthy();
});
