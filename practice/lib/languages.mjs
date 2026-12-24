// What the runner needs to know about each language.

import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HARNESS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'harness');

export const snake = (name) => name.replace(/(?<=[a-z0-9])([A-Z])/g, '_$1').toLowerCase();

const works = (command, args) => {
  const r = spawnSync(command, args, { encoding: 'utf8', timeout: 20_000 });
  return !r.error && r.status === 0;
};
const sources = (dir, ext) => readdirSync(dir).filter((f) => f.endsWith(ext)).map((f) => path.join(dir, f));

// Lighter start-up for these short compiles.
const JAVAC = ['-J-XX:TieredStopAtLevel=1', '-J-XX:+UseSerialGC', '-nowarn', '-proc:none', '-parameters'];
let harnessClasses;

/** Compile the harness once per run of the tool. */
function javaHarness() {
  if (!harnessClasses) {
    const out = mkdtempSync(path.join(tmpdir(), 'oa-harness-'));
    process.on('exit', () => rmSync(out, { recursive: true, force: true }));
    const r = spawnSync('javac', [...JAVAC, '-d', out, path.join(HARNESS, 'Harness.java')], { encoding: 'utf8', timeout: 60_000 });
    if (r.status !== 0) throw new Error(`The test harness did not compile. Java 17 or newer is needed.\n${r.stderr}`);
    harnessClasses = out;
  }
  return harnessClasses;
}

const spawned = (command, args) =>
  new Promise((resolve) => {
    let output = '';
    const child = spawn(command, args, { timeout: 60_000 });
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('error', (e) => resolve({ status: 1, output: String(e) }));
    child.on('close', (status) => resolve({ status, output }));
  });

/** Each `prepare(dir)` resolves to { command, args, cwd, cleanup } or { error }. */
export const LANGUAGES = {
  java: {
    label: 'Java',
    ext: '.java',
    fileFor: (cls) => `${cls}.java`,
    missing: 'Java needs a JDK (17 or newer), not just a JRE. On a Mac: brew install openjdk',
    // macOS ships a stub `javac` that exists but fails, so actually run it.
    available: () => works('javac', ['-version']) && works('java', ['-version']),
    async prepare(dir) {
      const harness = javaHarness();
      const out = mkdtempSync(path.join(tmpdir(), 'oa-java-'));
      const cleanup = () => rmSync(out, { recursive: true, force: true });
      const r = await spawned('javac', [...JAVAC, '-d', out, ...sources(dir, '.java')]);
      if (r.status !== 0) {
        cleanup();
        const text = r.output.replaceAll(`${dir}${path.sep}`, '').trim();
        return { error: text || 'javac did not finish' };
      }
      // Quick start matters more than peak speed for these short runs.
      return { command: 'java', args: ['-XX:TieredStopAtLevel=1', '-XX:+UseSerialGC', '-Xss4m', '-cp', `${out}${path.delimiter}${harness}`, 'Harness'], cwd: dir, cleanup };
    },
  },
  python: {
    label: 'Python',
    ext: '.py',
    fileFor: (cls) => `${snake(cls)}.py`,
    missing: 'Python 3.10 or newer is needed. On a Mac: brew install python',
    available: () => works('python3', ['-c', 'import sys; sys.exit(sys.version_info < (3, 10))']),
    async prepare(dir) {
      const files = sources(dir, '.py');
      const check = 'import ast,sys\nfor f in sys.argv[1:]:\n ast.parse(open(f,encoding="utf-8").read(), f)';
      const r = spawnSync('python3', ['-c', check, ...files], { encoding: 'utf8', timeout: 20_000 });
      if (r.status !== 0) return { error: r.stderr.split('\n').slice(-5).join('\n').replaceAll(`${dir}${path.sep}`, '').trim() };
      return { command: 'python3', args: ['-B', path.join(HARNESS, 'harness.py')], cwd: dir, cleanup: () => {} };
    },
  },
};

/** Copy a flat folder of source files. */
export function copyFiles(from, to) {
  mkdirSync(to, { recursive: true });
  for (const f of readdirSync(from, { withFileTypes: true })) if (f.isFile() && !f.name.startsWith('.')) copyFileSync(path.join(from, f.name), path.join(to, f.name));
}
