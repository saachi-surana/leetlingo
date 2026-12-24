// The one way the app talks to the user's Worker. Adds the shared secret and a
// time limit to every request.

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { getConfig } from '@/db/config';

const TOKEN_KEY = 'worker-token';
export const MIN_TOKEN_LENGTH = 24; // same rule as the Worker

/** Secure storage does not exist on web, so there it lasts for one visit. */
let webToken: string | null = null;

/** The secret lives in the device's keychain, never in SQLite or a backup. */
export async function getWorkerToken(): Promise<string | null> {
  if (Platform.OS === 'web') return webToken;
  return SecureStore.getItemAsync(TOKEN_KEY);
}

/** Save the secret, or remove it with null. */
export async function setWorkerToken(token: string | null): Promise<void> {
  if (Platform.OS === 'web') webToken = token;
  else if (token) await SecureStore.setItemAsync(TOKEN_KEY, token);
  else await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export type WorkerProblem = 'no-worker' | 'offline' | 'timeout' | 'unauthorized' | 'not-configured' | 'failed';
export class WorkerError extends Error {
  constructor(
    readonly problem: WorkerProblem,
    readonly status?: number,
    /** The Worker's own short reason, when it gave one. */
    readonly reason?: string,
  ) {
    super(EXPLAIN[problem] + (status && problem === 'failed' ? ` (HTTP ${status})` : ''));
  }
}
const EXPLAIN: Record<WorkerProblem, string> = {
  'no-worker': 'Set your Worker URL first.',
  offline: 'The Worker could not be reached. Check your connection and the URL.',
  timeout: 'The Worker took too long to answer.',
  unauthorized: 'The Worker refused the access token. Check it in Settings.',
  'not-configured': 'This Worker is not fully set up yet. See worker/README.md.',
  failed: 'The Worker reported a problem.',
};

/** The Worker's address without a trailing slash, or null when none is set. */
export async function workerBase(): Promise<string | null> {
  return (await getConfig())?.worker_url?.trim().replace(/\/+$/, '') || null;
}

/** The secret only travels encrypted, or within the home network for testing. */
export const isSafeAddress = (url: string): boolean =>
  /^https:\/\//i.test(url) || /^http:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/i.test(url);

/** Call a route and read its JSON. Throws WorkerError for anything but success. */
export async function callWorker<T>(path: string, options: { body?: unknown; timeoutMs?: number } = {}): Promise<T> {
  const base = await workerBase();
  if (!base) throw new WorkerError('no-worker');
  if (!isSafeAddress(base)) throw new WorkerError('offline');
  const token = await getWorkerToken();
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), options.timeoutMs ?? 20_000);
  try {
    const res = await fetch(`${base}${path}`, {
      method: options.body === undefined ? 'GET' : 'POST',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: abort.signal,
    });
    const data = (await res.json().catch(() => null)) as (T & { reason?: string }) | null;
    if (res.status === 401) throw new WorkerError('unauthorized', 401);
    if (!res.ok) throw new WorkerError(res.status === 503 && !data?.reason ? 'not-configured' : 'failed', res.status, data?.reason);
    if (data === null) throw new WorkerError('failed', res.status);
    return data;
  } catch (e) {
    if (e instanceof WorkerError) throw e;
    throw new WorkerError(abort.signal.aborted ? 'timeout' : 'offline');
  } finally {
    clearTimeout(timer);
  }
}
