#!/usr/bin/env node
// Laptop practice runner. `npm run oa` lists the commands.

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { encodeResult } from '../src/lib/resultCode.ts';
import { copyFiles, LANGUAGES } from './lib/languages.mjs';
import { estimateScore, listProjects, loadProject, PRACTICE } from './lib/projects.mjs';
import { runGroups } from './lib/run.mjs';

const WORKSPACE = process.env.OA_WORKSPACE ?? path.join(PRACTICE, 'workspace');
const CURRENT = path.join(WORKSPACE, '.current');
const KINDS = { project: 'Four-level projects', set: 'Timed task sets', integration: 'Integration exercises', debug: 'Debugging', 'ai-review': 'Fix the AI draft' };

const NOTES = {
  python: 'Names are written in camelCase here. In Python use snake_case: `openAccount` is `open_account`.',
  cpp: `In C++, use the Java signatures with the same method names, in the \`public:\` part of the class, and these types:

- \`boolean\` is \`bool\`, \`String\` is \`std::string\` and \`List<Integer>\` is \`std::vector<int>\`.
- A result that can be null is a \`std::optional\`, such as \`std::optional<int>\` for \`Integer\`. Return \`std::nullopt\` for null.
- Take strings and lists as \`const std::string&\` and \`const std::vector<int>&\`.
- A name that is a C++ keyword gets an underscore at the end: \`delete\` is \`delete_\`.

The tests stop at memory errors, signed overflow and other undefined behavior, and say where it happened.`,
};

class Stop extends Error {}
const say = (s = '') => console.log(s);
const minutes = (ms) => Math.floor(ms / 60_000);
const listed = (words, last) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} ${last} ${words.at(-1)}`);
const relative = (p) => path.relative(process.cwd(), p) || '.';
const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function find(id) {
  try {
    return loadProject(id);
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    throw new Stop(`There is no project called "${id}". Run: npm run oa list`);
  }
}

function openSession() {
  const name = existsSync(CURRENT) ? readFileSync(CURRENT, 'utf8').trim() : '';
  const file = path.join(WORKSPACE, name, '.session.json');
  if (!name || !existsSync(file)) throw new Stop('No session is open. Start one with: npm run oa start <project> -- --lang java');
  const session = JSON.parse(readFileSync(file, 'utf8'));
  const dir = path.dirname(file);
  return { session, dir, project: find(session.project), save: () => writeFileSync(file, JSON.stringify(session, null, 2)) };
}

function timeLine(project, session) {
  const used = (session.finishedAt ?? Date.now()) - session.startedAt;
  const over = Math.ceil(used / 60_000) - project.minutes;
  if (used <= project.minutes * 60_000) return `${project.minutes - minutes(used)} of ${project.minutes} minutes left`;
  return `${over} minute${over === 1 ? '' : 's'} over the ${project.minutes}-minute limit`;
}

/** SPEC.md holds the levels unlocked so far, newest last. */
function writeSpec(project, session, dir) {
  const shown = project.independent ? project.levels : project.levels.slice(0, session.unlocked);
  const note = NOTES[session.lang] ? `${NOTES[session.lang]}\n\n` : '';
  writeFileSync(path.join(dir, 'SPEC.md'), `# ${project.title}\n\n${note}${shown.map((l) => `## ${project.independent ? 'Task' : 'Level'} ${l.number}: ${l.title}\n\n${l.spec.trim()}\n`).join('\n')}`);
}

const commands = {
  list() {
    const projects = listProjects();
    for (const [kind, heading] of Object.entries(KINDS)) {
      const own = projects.filter((p) => p.kind === kind);
      if (own.length === 0) continue;
      say(`\n${heading}`);
      for (const p of own) say(`  ${p.id.padEnd(22)} ${String(p.minutes).padStart(3)} min  ${p.summary}`);
    }
    say('\nStart one: npm run oa start <project> -- --lang java');
  },

  start(id, { lang = 'java', restart }) {
    if (!id) throw new Stop('Which project? Run: npm run oa list');
    const command = `npm run oa start ${id} -- --lang ${lang}`;
    const project = find(id);
    if (!LANGUAGES[lang]) throw new Stop(`--lang can be ${listed(Object.keys(LANGUAGES), 'or')}`);
    if (!existsSync(project.starter(lang))) {
      const has = Object.keys(LANGUAGES).filter((l) => existsSync(project.starter(l)));
      throw new Stop(`${project.title} has no ${LANGUAGES[lang].label} version. It is available with --lang ${listed(has, 'or')}.`);
    }
    if (!LANGUAGES[lang].available()) throw new Stop(LANGUAGES[lang].missing);
    const name = `${id}-${lang}`;
    const dir = path.join(WORKSPACE, name);
    if (existsSync(dir)) {
      const file = path.join(dir, '.session.json');
      const open = !restart && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
      if (open && !open.finishedAt) {
        writeFileSync(CURRENT, name);
        say(`${project.title} (${LANGUAGES[lang].label}) goes on where you left it, in ${relative(dir)}. The clock never stopped: ${timeLine(project, open)}.`);
        say(`\nTo begin again instead: ${command} --restart\nYour old work is then kept in a dated folder.`);
        return;
      }
      if (!restart) throw new Stop(`You have finished this one, in ${relative(dir)}. To do it again: ${command} --restart\nYour old work is then kept in a dated folder.`);
      renameSync(dir, `${dir}-${new Date().toISOString().replace(/[:.]/g, '-')}`);
    }
    copyFiles(project.starter(lang), dir);
    const session = { project: id, lang, startedAt: Date.now(), unlocked: project.independent ? project.levels.length : 1, best: [] };
    writeFileSync(path.join(dir, '.session.json'), JSON.stringify(session, null, 2));
    writeFileSync(CURRENT, name);
    writeSpec(project, session, dir);
    say(`${project.title} (${LANGUAGES[lang].label}), ${project.minutes} minutes. The clock is running.`);
    say(`\n  Read  ${relative(path.join(dir, 'SPEC.md'))}\n  Edit  ${relative(dir)}/${project.independent ? `*${LANGUAGES[lang].ext}` : LANGUAGES[lang].fileFor(project.className)}\n  Test  npm run oa test`);
  },

  async test() {
    const { session, dir, project, save } = openSession();
    if (session.finishedAt) throw new Stop('This session is finished. Start another, or begin it again with --restart: npm run oa start ' + `${session.project} -- --lang ${session.lang} --restart`);
    if (!LANGUAGES[session.lang].available()) throw new Stop(LANGUAGES[session.lang].missing);
    const active = project.levels.slice(0, session.unlocked);
    // Counted from the moment you asked, not from when the tests are done.
    const inTime = Date.now() - session.startedAt <= project.minutes * 60_000;
    const result = await runGroups(session.lang, dir, active.map((l) => l.group), { server: await project.server() });
    if (result.compileError) {
      say('Your code does not compile yet:\n');
      say(result.compileError);
      process.exitCode = 1;
      return;
    }
    if (result.warnings) say(`The compiler warns about this:\n\n${result.warnings}\n`);
    const word = project.independent ? 'Task' : 'Level';
    result.groups.forEach((g, i) => {
      say(`${g.failures.length === 0 ? '✓' : '✗'} ${word} ${i + 1}: ${active[i].title}  ${g.passed}/${g.total}`);
      for (const f of g.failures.slice(0, 3)) {
        say(`    ${f.name}`);
        for (const line of f.trace.slice(-4)) say(`      ${line}`);
        say(`      → ${f.message}`);
        if (f.requests?.length) say(['The last requests to the server:', ...f.requests.map((r) => `  ${r}`)].map((l) => `        ${l}`).join('\n'));
      }
      if (g.failures.length > 3) say(`    and ${g.failures.length - 3} more`);
    });
    // Work after the limit still runs, but does not change the recorded result.
    if (inTime) session.best = result.groups.map((g) => ({ passed: g.passed, total: g.total }));
    const allPass = result.groups.every((g) => g.failures.length === 0);
    if (project.independent) {
      if (allPass) say('\nAll tasks pass. Finish with: npm run oa finish');
    } else if (allPass) {
      const snapshot = path.join(dir, '.snapshots', `level${session.unlocked}`);
      copyFiles(dir, snapshot);
      rmSync(path.join(snapshot, 'SPEC.md'), { force: true }); // the diffs are about your code
      if (session.unlocked < project.levels.length) {
        session.unlocked++;
        writeSpec(project, session, dir);
        say(`\nLevel ${session.unlocked} is unlocked: ${project.levels[session.unlocked - 1].title}. It has been added to SPEC.md.`);
      } else {
        say('\nEvery level passes. Finish with: npm run oa finish');
      }
    } else if (session.unlocked > 1 && result.groups.slice(0, -1).some((g) => g.failures.length > 0)) {
      say('\nAn earlier level broke. Fix that first.');
    }
    save();
    if (!allPass) process.exitCode = 1;
    if (!inTime) say('Time is up, so this run is not part of your result. Go on for practice, or finish with: npm run oa finish');
    say(timeLine(project, session));
  },

  status() {
    const { session, project, dir } = openSession();
    say(`${project.title} (${LANGUAGES[session.lang].label}) in ${relative(dir)}`);
    project.levels.forEach((l, i) => {
      const b = session.best[i];
      const state = i >= session.unlocked ? 'locked' : b ? `${b.passed}/${b.total} tests` : 'not tested yet';
      say(`  ${project.independent ? 'Task' : 'Level'} ${l.number}  ${state.padEnd(16)} ${i < session.unlocked ? l.title : ''}`);
    });
    say(timeLine(project, session));
    say(`Estimated score: ${estimateScore(project, session.best)} of 1000 (our estimate, not an official score)`);
  },

  finish() {
    const { session, dir, project, save } = openSession();
    session.finishedAt ??= Date.now();
    save();
    const passed = session.best.filter((b) => b.passed === b.total).length;
    const score = estimateScore(project, session.best);
    say(`${project.title}: ${passed} of ${project.levels.length} ${project.independent ? 'tasks' : 'levels'} passed, ${timeLine(project, session)}.`);
    say(`Estimated score: ${score} of 1000 (our estimate, not an official score)`);
    const snapshot = (n) => path.join(dir, '.snapshots', `level${n}`);
    for (let n = 2; existsSync(snapshot(n)); n++) {
      const r = spawnSync('git', ['diff', '--no-index', '--no-color', `level${n - 1}`, `level${n}`], { cwd: path.join(dir, '.snapshots'), encoding: 'utf8' });
      if (r.error) break;
      const added = (r.stdout.match(/^\+(?!\+\+)/gm) ?? []).length;
      const removed = (r.stdout.match(/^-(?!--)/gm) ?? []).length;
      say(`\n── Level ${n - 1} to ${n}: +${added} -${removed} ──`);
      say(r.stdout.split('\n').filter((l) => !/^(diff|index|---|\+\+\+) /.test(l)).join('\n').trim());
    }
    const code = encodeResult({
      project: project.number,
      lang: session.lang,
      levelsPassed: passed,
      score,
      minutes: minutes(session.finishedAt - session.startedAt),
      date: localDate(new Date(session.finishedAt)),
    });
    say(`\nResult code: ${code}\nEnter it in the app under Practice, OA practice, Enter a result code.`);
    if (!project.independent) say(`Compare with the reference solution: ${relative(path.join(project.dir, 'solutions', session.lang))}`);
  },
};

const HELP = `LeetLingo laptop practice

  npm run oa list                                what there is to practice
  npm run oa start <project> -- --lang java      copy a starter and start the clock
  npm run oa test                                test every unlocked level
  npm run oa status                              levels, time left and score
  npm run oa finish                              summary, diffs and a code for the app

Languages: ${Object.keys(LANGUAGES).join(', ')}. Not every project has every language.`;

// Leave through the exit handlers, which remove the temporary folders.
process.once('SIGINT', () => process.exit(130));

try {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: { lang: { type: 'string' }, restart: { type: 'boolean' }, help: { type: 'boolean' } } });
  const [name, ...rest] = positionals;
  // Without the extra `--`, npm keeps the options for itself. It passes them on
  // as variables, and the language as a word of its own.
  const word = rest.slice(1).find((w) => Object.hasOwn(LANGUAGES, w)) ?? process.env.npm_config_lang;
  values.lang ??= Object.hasOwn(LANGUAGES, word ?? '') ? word : undefined;
  values.restart ??= process.env.npm_config_restart === 'true';
  const odd = name === 'start' ? rest.slice(1).find((w) => !Object.hasOwn(LANGUAGES, w)) : undefined;
  if (odd) throw new Stop(`"${odd}" is not a language. Use: npm run oa start ${rest[0]} -- --lang ${listed(Object.keys(LANGUAGES), 'or')}`);
  if (!name || values.help) say(HELP);
  else if (!Object.hasOwn(commands, name)) throw new Stop(`Unknown command "${name}".\n\n${HELP}`);
  else await commands[name](...(name === 'start' ? [rest[0], values] : []));
} catch (e) {
  if (!(e instanceof Stop) && e.code !== 'ERR_PARSE_ARGS_UNKNOWN_OPTION') throw e;
  console.error(e.message);
  process.exitCode = 1;
}
