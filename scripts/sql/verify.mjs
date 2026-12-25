// Runs every query in the SQL track against a real SQLite database. A question
// with a numeric answer must return that number; model answers, fixes and
// broken queries must behave as the text says.

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'content', 'sql');
const DATA = `
CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, city TEXT);
INSERT INTO customers VALUES (1,'Ada','Oslo'),(2,'Ben','Rome'),(3,'Cleo','Oslo'),(4,'Dan',NULL);
CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER, day TEXT);
INSERT INTO orders VALUES (10,1,50,'2026-01-01'),(11,1,30,'2026-01-02'),(12,2,80,'2026-01-02'),(13,3,20,'2026-01-04'),(14,3,20,'2026-01-05'),(15,NULL,99,'2026-01-05');
CREATE TABLE employees (id INTEGER PRIMARY KEY, name TEXT, manager_id INTEGER, salary INTEGER);
INSERT INTO employees VALUES (1,'Mia',NULL,900),(2,'Noor',1,700),(3,'Omar',1,700),(4,'Pia',2,750),(5,'Quin',3,500);
CREATE TABLE skills (person TEXT, skill TEXT);
INSERT INTO skills VALUES ('Ada','java'),('Ada','sql'),('Ben','java'),('Ben','java'),('Cleo','java'),('Cleo','sql'),('Cleo','cpp'),('Dan','cpp');
CREATE TABLE events (user_id INTEGER, day TEXT, kind TEXT);
INSERT INTO events VALUES (1,'2026-03-01','signup'),(1,'2026-03-02','visit'),(1,'2026-03-08','visit'),(2,'2026-03-01','signup'),(2,'2026-03-02','visit'),(3,'2026-03-02','signup'),(3,'2026-03-09','visit'),(4,'2026-03-02','signup');`;

const db = new DatabaseSync(':memory:');
db.exec(DATA);
const run = (sql) => db.prepare(sql.trim().replace(/;$/, '')).all().map((r) => Object.values(r));

/** Results the lesson text states in words or tables. */
const EXPECT = {
  // Lesson bodies: every complete query, in order.
  'sql-order': [[[null, 99], [1, 80], [2, 80]]],
  'sql-null': [[], [['Dan']]],
  'sql-joins': [[['Ada', 2], ['Ben', 1], ['Cleo', 2], ['Dan', 0]]],
  'sql-top-per-group': [[[1, 11, 30], [2, 12, 80], [3, 14, 20]]],
  'sql-running': [[['2026-01-01', 50, 50, null], ['2026-01-02', 110, 160, 60], ['2026-01-04', 20, 180, -90], ['2026-01-05', 119, 299, 99]]],
  'sql-gaps': [[['2026-01-01', 2], ['2026-01-04', 2]]],
  'sql-write': [[[80]]],
  'sql-self': [[['Pia', 750, 'Noor']]],
  'sql-sets': [[['Ada'], ['Cleo']]],
  'sql-pivot': [[['2026-01-01', 1, 1, 100], ['2026-01-02', 2, 1, 50], ['2026-01-04', 1, 0, 0], ['2026-01-05', 2, 1, 50]]],
  'sql-retention': [[['2026-03-01', 2, 1], ['2026-03-02', 2, 1]]],
  'sql-frames': [[['2026-01-01', 50, 50], ['2026-01-02', 110, 160], ['2026-01-04', 20, 180], ['2026-01-05', 119, 249]]],
  'sql-recursive': [[['Mia', 0], ['Noor', 1], ['Omar', 1], ['Pia', 2], ['Quin', 2]]],
  // Model answers of the writing exercises.
  'sql-write-q1': [[['Oslo', 120], ['Rome', 80]]],
  'sql-write-q2': [[[1, 10, '2026-01-01', 50], [2, 12, '2026-01-02', 80], [3, 13, '2026-01-04', 20]]],
  'sql-write-q3': [[[1], [3]]],
  'sql-sets-q5': [[[1]]],
  'sql-retention-q5': [[[4]]],
};
/** Questions about one row of the result. */
const PICK = { 'sql-running-q2': (rows) => rows.find((r) => r[0] === 11)[1] };
/** A broken query and its fix: what each returns. */
const BUGS = {
  'sql-null-q5': { broken: (rows) => rows.length === 0, fix: (sql, fix) => fix, fixed: (rows) => rows.join() === 'Dan' },
  'sql-top-per-group-q4': { broken: (rows) => rows.length === 6, fix: (sql, fix) => sql.replace(/ {4}PARTITION BY id/, fix), fixed: (rows) => rows.length === 4 },
  'sql-self-q3': { broken: (rows) => rows.length === 4, fix: (sql, fix) => sql.replace('JOIN employees m', fix), fixed: (rows) => rows.length === 5 && rows[0][1] === null },
  'sql-sets-q3': { broken: (rows) => rows.flat().includes('Cleo'), fix: (sql, fix) => sql.replace(/WHERE.*/, fix), fixed: (rows) => rows.flat().join() === 'Ada,Ben' },
};

const problems = [];
let checked = 0;
const compare = (what, sql, want) => {
  checked++;
  try {
    const got = JSON.stringify(run(sql));
    if (got !== JSON.stringify(want)) problems.push(`${what}: expected ${JSON.stringify(want)}, got ${got}`);
  } catch (e) {
    problems.push(`${what}: ${e.message}`);
  }
};
const blocks = (text) => [...text.matchAll(/```sql\n([\s\S]*?)```/g)].map((m) => m[1]).filter((sql) => /^\s*(SELECT|WITH)\b/.test(sql));

const lessons = readdirSync(ROOT, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .flatMap((d) => readdirSync(path.join(ROOT, d.name)).map((f) => JSON.parse(readFileSync(path.join(ROOT, d.name, f), 'utf8'))));

for (const lesson of lessons) {
  const texts = [[lesson.id, lesson.body], ...lesson.exercises.filter((e) => e.modelAnswer).map((e) => [e.id, e.modelAnswer])];
  for (const [id, text] of texts) {
    const queries = blocks(text);
    const wanted = EXPECT[id] ?? [];
    if (queries.length !== wanted.length) problems.push(`${id}: ${queries.length} queries but ${wanted.length} expected results`);
    queries.forEach((sql, i) => compare(`${id}, query ${i + 1}`, sql, wanted[i]));
  }
  for (const e of lesson.exercises) {
    if (e.code?.lang !== 'sql') continue;
    checked++;
    try {
      const rows = run(e.code.source);
      if (e.kind === 'numeric') {
        const value = PICK[e.id] ? PICK[e.id](rows) : /How many rows/.test(e.prompt) ? rows.length : rows[0][0];
        if (value !== e.answer) problems.push(`${e.id}: the answer says ${e.answer}, SQLite says ${value}`);
      } else {
        const bug = BUGS[e.id];
        if (!bug) problems.push(`${e.id}: no check for this query`);
        else if (!bug.broken(rows)) problems.push(`${e.id}: the broken query does not fail as described`);
        else if (!bug.fixed(run(bug.fix(e.code.source, e.fix)))) problems.push(`${e.id}: the fix does not work`);
      }
    } catch (err) {
      problems.push(`${e.id}: ${err.message}`);
    }
  }
}
if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`sql: ${checked} queries agree with SQLite`);
