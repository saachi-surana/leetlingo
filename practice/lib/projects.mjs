// Reads practice/projects. Layout of one project:
//
//   project.json            id, number, kind, title, summary, minutes, className, levels
//   spec/level1.md ...      what to build
//   tests/level1.txt ...    see cases.mjs
//   starter/<lang>/         what the learner begins with
//   solutions/<lang>/levelN/  reference answer for each level
//   server.mjs              optional mock HTTP server for integration exercises

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { parseCases } from './cases.mjs';

export const PRACTICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PROJECTS = path.join(PRACTICE, 'projects');
export const REVIEWS = path.join(PRACTICE, 'reviews');

/**
 * Code review exercises: code/ as shown in the app, fixed/ when it has a bug,
 * driver/ when the test needs help calling it, and test.txt.
 */
export function listReviews(root = REVIEWS) {
  if (!existsSync(root)) return [];
  return readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => {
      const dir = path.join(root, d.name);
      const meta = JSON.parse(readFileSync(path.join(dir, 'review.json'), 'utf8'));
      return { ...meta, dir, group: { className: meta.className, cases: parseCases(readFileSync(path.join(dir, 'test.txt'), 'utf8'), `${d.name}/test.txt`) } };
    });
}

/** kind: 'project' (levels build on each other), 'set' (independent tasks),
 *  'integration' or 'ai-review' (levels, with a server or a flawed draft). */
export function loadProject(id, root = PROJECTS) {
  const dir = path.join(root, id);
  const meta = JSON.parse(readFileSync(path.join(dir, 'project.json'), 'utf8'));
  const independent = meta.kind === 'set';
  return {
    ...meta,
    dir,
    independent,
    levels: meta.levels.map((level, i) => {
      const n = i + 1;
      const testFile = path.join(dir, 'tests', `level${n}.txt`);
      return {
        ...level,
        number: n,
        spec: readFileSync(path.join(dir, 'spec', `level${n}.md`), 'utf8'),
        group: { className: level.className ?? meta.className, cases: parseCases(readFileSync(testFile, 'utf8'), path.relative(root, testFile)) },
      };
    }),
    starter: (lang) => path.join(dir, 'starter', lang),
    solution: (lang, n) => path.join(dir, 'solutions', lang, `level${n}`),
    server: async () => (existsSync(path.join(dir, 'server.mjs')) ? (await import(pathToFileURL(path.join(dir, 'server.mjs')))).start : undefined),
  };
}

export function listProjects(root = PROJECTS) {
  return readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(path.join(root, d.name, 'project.json')))
    .map((d) => loadProject(d.name, root))
    .sort((a, b) => a.number - b.number);
}

/**
 * Points out of 1000, by the share of tests passing at each level, weighted
 * toward later levels. Our own estimate, not any company's scoring.
 */
export function estimateScore(project, groups) {
  const total = project.levels.reduce((n, l) => n + l.points, 0);
  const earned = project.levels.reduce((n, l, i) => n + (groups[i] ? (l.points * groups[i].passed) / groups[i].total : 0), 0);
  return Math.round((1000 * earned) / total);
}
