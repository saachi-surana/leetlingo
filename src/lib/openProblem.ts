import * as WebBrowser from 'expo-web-browser';

import { leetcodeUrl } from '@/lib/leetcode';
import { syncFromWorker } from '@/lib/sync';

/** Open a problem, and look for the solve afterward. On iOS the page is a sheet
 *  inside the app, so the app never leaves the foreground, and closing the sheet
 *  is the only sign that the user is back. */
export async function openProblem(slug: string): Promise<void> {
  try {
    await WebBrowser.openBrowserAsync(leetcodeUrl(slug));
    await syncFromWorker();
  } catch {
    // No browser or no connection. The next sync tries again.
  }
}
