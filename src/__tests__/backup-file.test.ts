import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { shareTextFile } from '@/lib/backupFile';

jest.mock('expo-file-system', () => ({ File: jest.fn(), Paths: { cache: 'cache' } }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn(async () => {}) }));

it('opens the share sheet only when the whole file is written', async () => {
  let written = () => {};
  const write = jest.fn(() => new Promise<void>((r) => (written = r)));
  (File as unknown as jest.Mock).mockImplementation(() => ({ create: jest.fn(), write, uri: 'file:///cache/x.json' }));
  const saved = shareTextFile('x.json', '{"a":1}');
  await new Promise((r) => setTimeout(r, 0));
  expect(write).toHaveBeenCalledWith('{"a":1}');
  expect(Sharing.shareAsync).not.toHaveBeenCalled();
  written();
  await saved;
  expect(Sharing.shareAsync).toHaveBeenCalledTimes(1);
});
