#!/usr/bin/env node
// Proves the practice material works. For every project and language:
//   - the solution for each level passes that level and all earlier ones
//   - the starter fails, and the previous level's solution fails the new level
// Unchanged projects are skipped using a hash of their files; --all reruns them.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import path from 'node:path';

import { LANGUAGES } from './lib/languages.mjs';
import { listProjects, PRACTICE } from './lib/projects.mjs';
import { runGroups } from './lib/run.mjs';

const CACHE = path.resolve(PRACTICE, '..', 'node_modules', '.cache', 'practice-validation.json');
const all = process.argv.includes('--all');
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));

function hashDir(dir, hash = createHash('sha256')) {
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) hashDir(p, hash);
    else hash.update(path.relative(PRACTICE, p)).update('\0').update(readFileSync(p)).update('\0');
  }
  return hash;
}
const toolsHash = hashDir(path.join(PRACTICE, 'lib')).update(hashDir(path.join(PRACTICE, 'harness')).digest('hex')).digest('hex');
const cache = !all && existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};

/** Every check for one project in one language, as independent jobs. */
function jobsFor(project, lang) {
  const where = `${project.id} ${lang}`;
  const groups = project.levels.map((l) => l.group);
  const jobs = [];
  const check = (label, dir, wanted, judge) =>
    jobs.push(async () => {
      if (!existsSync(dir)) return [`${where}: ${label} is missing`];
      const r = await runGroups(lang, dir, wanted, { server: await project.server(), timeoutMs: 8000 });
      if (r.compileError) return [`${where}: ${label} does not compile\n${r.compileError}`];
      return judge(r.groups).map((m) => `${where}: ${label} ${m}`);
    });
  const mustPass = (results) =>
    results.flatMap((g, i) => g.failures.map((f) => `fails level ${i + 1}, "${f.name}"\n    ${f.trace.slice(-3).join('\n    ')}\n    → ${f.message}`));

  if (project.independent) {
    check('solution', project.solution(lang, 1), groups, mustPass);
    check('starter', project.starter(lang), groups, (r) => r.flatMap((g, i) => (g.passed === g.total ? [`already passes task ${i + 1}`] : [])));
    return jobs;
  }
  check('starter', project.starter(lang), groups.slice(0, 1), (r) => (r[0].failures.length === 0 ? ['already passes level 1'] : []));
  for (let n = 1; n <= project.levels.length; n++) {
    check(`level ${n} solution`, project.solution(lang, n), groups.slice(0, n), mustPass);
    if (n < project.levels.length) {
      check(`level ${n} solution`, project.solution(lang, n), [groups[n]], (r) => (r[0].failures.length === 0 ? [`already passes level ${n + 1}, so that level tests nothing new`] : []));
    }
  }
  return jobs;
}

const languages = Object.keys(LANGUAGES).filter((lang) => {
  const ok = LANGUAGES[lang].available();
  if (!ok) console.log(`${LANGUAGES[lang].label} is not installed: its solutions are NOT verified. ${LANGUAGES[lang].missing}`);
  return ok;
});

const errors = [];
const queue = [];
let skipped = 0;
for (const project of listProjects().filter((p) => only.length === 0 || only.includes(p.id))) {
  const hash = createHash('sha256').update(toolsHash).update(hashDir(project.dir).digest('hex')).digest('hex');
  for (const lang of languages) {
    if (!existsSync(project.starter(lang))) continue;
    const key = `${project.id}:${lang}`;
    if (cache[key] === hash) {
      skipped++;
      continue;
    }
    const jobs = jobsFor(project, lang);
    let left = jobs.length;
    let clean = true;
    for (const job of jobs)
      queue.push(async () => {
        const found = await job();
        if (found.length > 0) clean = false;
        errors.push(...found);
        if (--left === 0) {
          if (clean) cache[key] = hash;
          else delete cache[key];
        }
      });
  }
}
const total = queue.length;
await Promise.all(
  Array.from({ length: Math.max(2, Math.floor(availableParallelism() / 2)) }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) await job();
  }),
);
mkdirSync(path.dirname(CACHE), { recursive: true });
writeFileSync(CACHE, JSON.stringify(cache));

if (errors.length > 0) {
  console.error(errors.join('\n'));
  console.error(`\n${errors.length} problem(s) in practice/`);
  process.exit(1);
}
console.log(`practice: ${total} checks passed, ${skipped} unchanged project(s) skipped, languages: ${languages.join(', ')}`);
