import type * as SQLite from 'expo-sqlite';

import { getDb } from '@/db/schema';

/**
 * Self-rated experience level, collected in onboarding. Drives the picker's
 * difficulty mix — a Beginner sees no Hard problems until they've built a track
 * record (see difficultyPlanForSkill in src/lib/picker.ts). Null for installs
 * that onboarded before this field existed (treated as Advanced = unchanged).
 */
export type SkillLevel = 'Beginner' | 'Intermediate' | 'Advanced';

/**
 * App configuration, populated by the onboarding wizard (SPEC section 4).
 * Persisted as a single row (id = 1). JSON-array columns (target_companies,
 * weak_topics) are stored as strings and parsed on read.
 */
export type Config = {
  leetcode_username: string | null;
  target_companies: string[];
  weak_topics: string[];
  motivation: string | null;
  interview_date: string | null; // ISO date, null when no interview scheduled
  problems_per_day: number | null;
  skill_level: SkillLevel | null;
  notif_time: string | null;
  timezone: string | null;
  push_token: string | null;
  onboarding_complete: boolean;
  worker_url: string | null; // deployed Worker base URL, set in Settings
  active_tracks: string[] | null; // null until chosen: treat as all tracks
  daily_goal_minutes: number | null;
  streak_leetcode_only: boolean;
  ai_enabled: boolean;
};

/** Row shape as stored in SQLite — JSON columns are strings, flag is 0/1. */
type ConfigRow = {
  leetcode_username: string | null;
  target_companies: string | null;
  weak_topics: string | null;
  motivation: string | null;
  interview_date: string | null;
  problems_per_day: number | null;
  skill_level: string | null;
  notif_time: string | null;
  timezone: string | null;
  push_token: string | null;
  onboarding_complete: number | null;
  worker_url: string | null;
  active_tracks: string | null;
  daily_goal_minutes: number | null;
  streak_leetcode_only: number | null;
  ai_enabled: number | null;
};

/** Partial update — any subset of the user-writable config fields. */
export type ConfigUpdate = Partial<{
  leetcode_username: string | null;
  target_companies: string[];
  weak_topics: string[];
  motivation: string | null;
  interview_date: string | null;
  problems_per_day: number | null;
  skill_level: SkillLevel | null;
  notif_time: string | null;
  timezone: string | null;
  push_token: string | null;
  onboarding_complete: boolean;
  worker_url: string | null;
  active_tracks: string[];
  daily_goal_minutes: number | null;
  streak_leetcode_only: boolean;
  ai_enabled: boolean;
}>;

function parseJsonArray(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

function toConfig(row: ConfigRow): Config {
  return {
    leetcode_username: row.leetcode_username,
    target_companies: parseJsonArray(row.target_companies),
    weak_topics: parseJsonArray(row.weak_topics),
    motivation: row.motivation,
    interview_date: row.interview_date,
    problems_per_day: row.problems_per_day,
    skill_level: (row.skill_level as SkillLevel | null) ?? null,
    notif_time: row.notif_time,
    timezone: row.timezone,
    push_token: row.push_token,
    onboarding_complete: row.onboarding_complete === 1,
    worker_url: row.worker_url,
    active_tracks: row.active_tracks ? parseJsonArray(row.active_tracks) : null,
    daily_goal_minutes: row.daily_goal_minutes,
    streak_leetcode_only: row.streak_leetcode_only === 1,
    ai_enabled: row.ai_enabled === 1,
  };
}

// Screens subscribe to know when config changes. Focus events alone are not
// reliable on native tabs when switching between sibling tabs (e.g. changing
// skill_level in Settings and returning to Home), so setConfig notifies
// listeners directly — mirrors subscribeAttempts in src/db/attempts.ts.
const listeners = new Set<() => void>();

/** Subscribe to config-row changes. Returns an unsubscribe function. */
export function subscribeConfig(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyConfigChanged(): void {
  for (const listener of listeners) listener();
}

/**
 * Read the single config row. Returns null before onboarding has written
 * anything — callers treat null as "onboarding not complete".
 */
export async function getConfig(): Promise<Config | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<ConfigRow>(
    'SELECT * FROM Config WHERE id = 1',
  );
  return row ? toConfig(row) : null;
}

/** True only when a config row exists with onboarding_complete = 1. */
export async function isOnboardingComplete(): Promise<boolean> {
  const config = await getConfig();
  return config?.onboarding_complete ?? false;
}

const PICK_SETTINGS: (keyof ConfigUpdate)[] = ['target_companies', 'weak_topics', 'problems_per_day', 'skill_level', 'worker_url'];

// Column serializers — map a ConfigUpdate field to its stored value.
const SERIALIZERS: {
  [K in keyof ConfigUpdate]-?: (value: ConfigUpdate[K]) => unknown;
} = {
  leetcode_username: (v) => v ?? null,
  target_companies: (v) => JSON.stringify(v ?? []),
  weak_topics: (v) => JSON.stringify(v ?? []),
  motivation: (v) => v ?? null,
  interview_date: (v) => v ?? null,
  problems_per_day: (v) => v ?? null,
  skill_level: (v) => v ?? null,
  notif_time: (v) => v ?? null,
  timezone: (v) => v ?? null,
  push_token: (v) => v ?? null,
  onboarding_complete: (v) => (v ? 1 : 0),
  worker_url: (v) => v ?? null,
  active_tracks: (v) => JSON.stringify(v ?? []),
  daily_goal_minutes: (v) => v ?? null,
  streak_leetcode_only: (v) => (v ? 1 : 0),
  ai_enabled: (v) => (v ? 1 : 0),
};

/**
 * Upsert a subset of config fields into the single row (id = 1). Each
 * onboarding screen calls this with only the fields it owns; unspecified
 * columns keep their existing value (or DEFAULT on first insert).
 */
export async function setConfig(update: ConfigUpdate): Promise<void> {
  const keys = Object.keys(update) as (keyof ConfigUpdate)[];
  if (keys.length === 0) return;

  const before = await getConfig();
  const db = await getDb();
  const columns = keys.map((k) => k as string);
  const values = keys.map(
    (k) => SERIALIZERS[k](update[k] as never) as SQLite.SQLiteBindValue,
  );

  // INSERT the row (id = 1) if absent, otherwise UPDATE only the given
  // columns via ON CONFLICT — leaves other columns untouched.
  const insertCols = ['id', ...columns].join(', ');
  const insertPlaceholders = ['1', ...columns.map(() => '?')].join(', ');
  const updateAssignments = columns.map((c) => `${c} = excluded.${c}`).join(', ');

  await db.runAsync(
    `INSERT INTO Config (${insertCols}) VALUES (${insertPlaceholders})
     ON CONFLICT(id) DO UPDATE SET ${updateAssignments}`,
    ...values,
  );

  // These decide the daily picks, so choose again.
  if (keys.some((k) => PICK_SETTINGS.includes(k) && JSON.stringify(before?.[k]) !== JSON.stringify(update[k]))) await db.execAsync('DELETE FROM DailyPick');

  // Notify subscribers (e.g. Home's daily picks) so a change made on another
  // tab is reflected without relying on native-tab focus events firing.
  notifyConfigChanged();
}
