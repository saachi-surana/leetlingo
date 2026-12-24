// The learner's own interview stories. Personal text: kept on the phone and in
// their own backup, and never sent to Claude.

import { getDb, newId } from '@/db/schema';
import { notifySessionsChanged } from '@/db/sessions';

export type Story = { id: string; title: string; problem: string; actions: string; result: string; learned: string; themes: string[]; updated_at: string };
export type StoryDraft = Omit<Story, 'id' | 'updated_at'> & { id?: string };
export const EMPTY_STORY: StoryDraft = { title: '', problem: '', actions: '', result: '', learned: '', themes: [] };

const read = (r: Omit<Story, 'themes'> & { themes: string }): Story => ({ ...r, themes: JSON.parse(r.themes) as string[] });

export async function getStories(): Promise<Story[]> {
  const db = await getDb();
  return (await db.getAllAsync<Omit<Story, 'themes'> & { themes: string }>('SELECT * FROM Story ORDER BY updated_at DESC')).map(read);
}

export async function saveStory(s: StoryDraft): Promise<string> {
  const db = await getDb();
  const id = s.id ?? newId();
  await db.runAsync(
    'INSERT OR REPLACE INTO Story (id, title, problem, actions, result, learned, themes, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    id, s.title.trim(), s.problem.trim(), s.actions.trim(), s.result.trim(), s.learned.trim(), JSON.stringify(s.themes), new Date().toISOString(),
  );
  notifySessionsChanged();
  return id;
}

export async function deleteStory(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM Story WHERE id = ?', id);
  notifySessionsChanged();
}
