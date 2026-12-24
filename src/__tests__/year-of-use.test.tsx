import { render, screen } from '@testing-library/react-native';

import HomeScreen from '@/app/(tabs)/index';
import InsightsScreen from '@/app/(tabs)/insights';
import WeekScreen from '@/app/week';
import { getTracks } from '@/content';
import { localDateString } from '@/db/attempts';
import { getDb, resetDbForTests } from '@/db/schema';
import { savePlan } from '@/db/plan';
import { applySnapshot, buildSnapshot, countRows } from '@/lib/backup';
import { addDays } from '@/lib/spacedRepetition';

// A year of heavy use: 40 answers, 3 activities and 3 LeetCode attempts a day.
it('stays quick after a year of daily practice', async () => {
  resetDbForTests();
  const db = await getDb();
  const today = localDateString();
  const lessons = getTracks().flatMap((t) => t.units.flatMap((u) => u.lessons.map((l) => ({ track: t.id, id: l.id, skill: l.skill ?? null }))));
  await db.execAsync('BEGIN');
  for (let d = 0; d < 365; d++) {
    const date = addDays(today, -d);
    for (let i = 0; i < 40; i++) {
      const l = lessons[(d * 7 + i) % lessons.length];
      await db.runAsync('INSERT INTO ExerciseAttempt (id, exercise_id, lesson_id, track, skill, correct, seconds, date) VALUES (?, ?, ?, ?, ?, ?, 30, ?)', `e${d}-${i}`, `${l.id}-q${(i % 4) + 1}`, l.id, l.track, l.skill, i % 3 ? 1 : 0, date);
    }
    for (let i = 0; i < 3; i++) {
      const l = lessons[(d + i) % lessons.length];
      await db.runAsync("INSERT INTO DailyActivity (id, date, kind, track, ref_id, seconds) VALUES (?, ?, 'lesson', ?, ?, 300)", `a${d}-${i}`, date, l.track, l.id);
      await db.runAsync("INSERT INTO Attempt (id, problem_slug, tags, difficulty, result, source, time_spent_sec, hints_used, date) VALUES (?, ?, '[\"Array\"]', 'Medium', 'solved', 'auto', 0, 0, ?)", `s${d}-${i}`, `p${(d * 3 + i) % 400}`, date);
    }
  }
  await db.execAsync('COMMIT');
  await savePlan({ preset: 'swe', company: null, date: addDays(today, 60), minutes_per_day: 45 });
  const snapshot = await buildSnapshot();
  expect(countRows(snapshot)).toBeGreaterThan(16_000);
  if (process.env.SHOW_TIMES) process.stdout.write(`backup MB ${JSON.stringify(snapshot).length / 1e6}\n`);

  const before = performance.now();
  await applySnapshot(JSON.parse(JSON.stringify(snapshot)));
  expect(performance.now() - before).toBeLessThan(10_000);
  expect(await buildSnapshot()).toMatchObject({ tables: snapshot.tables });

  const timed = async (screenUnderTest: React.ReactElement, text: string | RegExp) => {
    const start = performance.now();
    const { unmount } = await render(screenUnderTest);
    await screen.findByText(text);
    const ms = performance.now() - start;
    await unmount();
    return ms;
  };
  const times = { home: await timed(<HomeScreen />, 'Today'), insights: await timed(<InsightsScreen />, 'Milestones'), week: await timed(<WeekScreen />, 'Since Monday') };
  if (process.env.SHOW_TIMES) process.stdout.write(`${JSON.stringify(times)}\n`);
  // Generous, since tests share the machine. It is here to catch work that grows
  // with the square of the history, not to measure milliseconds.
  for (const ms of Object.values(times)) expect(ms).toBeLessThan(5000);
}, 60_000);
