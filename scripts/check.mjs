#!/usr/bin/env node
// The one command that must pass before every commit: `npm run check`.
// The steps do not depend on each other, so they run at the same time.

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const worker = path.join(root, 'worker');
const bin = (name, dir = root) => path.join(dir, 'node_modules', '.bin', name);

function run(name, command, args, cwd = root) {
  const started = Date.now();
  return new Promise((resolve) => {
    let output = '';
    const child = spawn(command, args, { cwd, env: { ...process.env, CI: '1', FORCE_COLOR: '0' } });
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('error', (e) => resolve({ name, code: 1, output: String(e), ms: 0 }));
    child.on('close', (code) => {
      const ms = Date.now() - started;
      console.log(`${code === 0 ? 'ok  ' : 'FAIL'} ${name} (${(ms / 1000).toFixed(1)}s)`);
      resolve({ name, code, output, ms });
    });
  });
}

// A clean checkout has no Worker dependencies yet.
if (!existsSync(path.join(worker, 'node_modules'))) {
  const install = await run('worker install', 'npm', ['ci'], worker);
  if (install.code !== 0) {
    console.error(install.output);
    process.exit(1);
  }
}

const results = await Promise.all([
  run('typecheck', bin('tsc'), ['--noEmit']),
  run('lint', bin('expo'), ['lint']),
  run('unit tests', bin('jest'), []),
  run('content', 'node', ['scripts/content/build.js', '--check']),
  run('practice runner', 'node', ['--no-warnings', '--test', 'practice/test/runner.test.mjs']),
  run('practice content', 'node', ['practice/validate.mjs']),
  run('quant answers', 'node', ['scripts/quant/verify.mjs']),
  run('sql answers', 'node', ['--no-warnings', 'scripts/sql/verify.mjs']),
  run('worker typecheck', bin('tsc', worker), ['--noEmit', '--incremental', '--tsBuildInfoFile', 'node_modules/.cache/worker.tsbuildinfo'], worker),
  // The same limit as in jest.config.js: ten steps at once make a slow test slower.
  run('worker tests', bin('vitest', worker), ['run', '--testTimeout=20000'], worker),
]);

const failed = results.filter((r) => r.code !== 0);
for (const f of failed) console.error(`\n--- ${f.name} ---\n${f.output}`);
const practice = results.find((r) => r.name === 'practice content')?.output.trim();
if (practice) console.log(practice);
const tests = results.find((r) => r.name === 'unit tests')?.output.match(/^Tests:.*$/m)?.[0];
if (tests) console.log(tests);
console.log(failed.length === 0 ? 'check passed' : `check failed: ${failed.map((f) => f.name).join(', ')}`);
process.exit(failed.length === 0 ? 0 : 1);
