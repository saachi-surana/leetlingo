// Moves a backup between this phone and a file the user keeps: Files, iCloud
// Drive, a message to themselves. The .web variant covers the browser.

import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** Open the share sheet with a new file. */
export async function shareTextFile(name: string, text: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('This device cannot share files.');
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  // Not a promise in SDK 57, but one from SDK 58 on. Without the await, the
  // share sheet would then open on an empty file.
  await file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' });
}

/** The text of a file the user picks, or null if they cancel. */
export async function pickTextFile(): Promise<string | null> {
  // Some apps save JSON with another type, so any file may be chosen.
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  return picked.canceled ? null : new File(picked.assets[0].uri).text();
}
