// iOS can end the app at any moment. What was half written must not survive.

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { getActivity, logActivity } from '@/db/activity';
import { getDb, together } from '@/db/schema';
import { TestDatabase } from '@/test/sqlite';

// The same module the app imports, so that the queued database is the one opened.
const { __setNextDatabase } = jest.requireActual('../../__mocks__/expo-sqlite');

it('closing the app in the middle of a write keeps the last complete state', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'leetlingo-'));
  try {
    const file = path.join(dir, 'app.db');
    const raw = new DatabaseSync(file);
    __setNextDatabase(new TestDatabase(raw));
    await getDb();
    await logActivity({ kind: 'lesson', track: 'dsa', ref_id: 'before', seconds: 1 });
    let halfway = () => {};
    const reached = new Promise<void>((r) => (halfway = r));
    void together(async () => {
      await logActivity({ kind: 'lesson', track: 'dsa', ref_id: 'half', seconds: 1 });
      halfway();
      await new Promise(() => {}); // the app is gone before this returns
    });
    await reached;
    expect(await getActivity()).toHaveLength(2);
    raw.close();

    const reopened = new DatabaseSync(file);
    expect(reopened.prepare('SELECT ref_id FROM DailyActivity').all().map((r) => r.ref_id)).toEqual(['before']);
    reopened.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
