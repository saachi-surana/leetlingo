// What the runner needs to know about each language.

import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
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

const spawned = (command, args, cwd) =>
  new Promise((resolve) => {
    let output = '';
    const child = spawn(command, args, { timeout: 60_000, cwd });
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('error', (e) => resolve({ status: 1, output: String(e) }));
    child.on('close', (status) => resolve({ status, output }));
  });

// ---- C++ ----

// -O0 compiles fastest and keeps every function in the crash reports. The
// sanitizers and library checks turn silent memory mistakes into messages.
const CPP_FLAGS = ['-std=c++20', '-O0', '-g1', '-Wall', '-Wno-mismatched-tags', '-fno-finite-loops', '-D_LIBCPP_HARDENING_MODE=_LIBCPP_HARDENING_MODE_DEBUG', '-D_GLIBCXX_ASSERTIONS'];
const SANITIZE = ['-fsanitize=address,undefined', '-fno-sanitize-recover=all'];
const CPP_ENV = {
  ASAN_OPTIONS: 'handle_abort=1:abort_on_error=0:detect_leaks=0:detect_stack_use_after_return=1',
  UBSAN_OPTIONS: 'print_stacktrace=1:abort_on_error=0',
};
const CPP_HARNESS = path.join(HARNESS, 'harness.hpp');

let cppCompiler;
/** The first compiler that builds and runs a small C++20 program, or null. */
function findCpp() {
  if (cppCompiler !== undefined) return cppCompiler;
  const dir = mkdtempSync(path.join(tmpdir(), 'oa-cpp-probe-'));
  try {
    const source = path.join(dir, 'probe.cpp');
    writeFileSync(source, '#include <string>\n#include <utility>\ntemplate <class T> concept Sized = requires(T t) { t.size(); };\nint main() { return Sized<std::string> && std::in_range<int>(1L) ? 0 : 1; }\n');
    for (const command of ['clang++', 'g++']) {
      // Some installs lack the sanitizer libraries; the tests still run without.
      for (const flags of [[...CPP_FLAGS, ...SANITIZE], CPP_FLAGS]) {
        const out = path.join(dir, 'probe');
        const built = spawnSync(command, [...flags, source, '-o', out], { encoding: 'utf8', timeout: 60_000 });
        if (built.error) break;
        if (built.status === 0 && works(out, [])) {
          const clang = /clang/.test(spawnSync(command, ['--version'], { encoding: 'utf8' }).stdout ?? '');
          return (cppCompiler = { command, clang, flags: [...flags, clang ? '-ferror-limit=5' : '-fmax-errors=5'] });
        }
      }
    }
    return (cppCompiler = null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

let cppPrepared = 0;
let precompiled;
/**
 * How to include the harness. A precompiled header costs more than it saves for
 * a single compile, so it is only built when this process compiles several times.
 */
async function cppHarness({ command, clang, flags }) {
  if (!clang || cppPrepared < 2) return ['-include', CPP_HARNESS];
  precompiled ??= (async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'oa-cpp-harness-'));
    process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
    const out = path.join(dir, 'harness.pch');
    const r = await spawned(command, [...flags, '-fpch-instantiate-templates', '-x', 'c++-header', CPP_HARNESS, '-o', out]);
    if (r.status !== 0) throw new Error(`The test harness did not compile. A compiler with C++20 is needed.\n${r.output}`);
    return ['-include-pch', out];
  })();
  return precompiled;
}

const CPP_KEYWORDS = new Set(
  'alignas and asm auto bool break case catch char class concept const continue default delete do double else enum explicit export extern false float for friend goto if inline int long mutable namespace new not operator or private protected public register requires return short signed sizeof static struct switch template this throw true try typedef typeid typename union unsigned using virtual void volatile while xor'.split(' '),
);
/** `delete` cannot be a method name in C++, so it is written `delete_`. */
export const cppName = (name) => (CPP_KEYWORDS.has(name) ? `${name}_` : name);

const cppKinds = (args) => args.map((a) => (a === null ? "'n'" : typeof a === 'boolean' ? "'b'" : typeof a === 'number' ? "'i'" : Array.isArray(a) ? "'l'" : "'s'")).join(', ');

/** The program that calls one class. See harness.hpp. */
function cppDriver(cls, file, groups) {
  const cases = groups.filter((g) => g.className === cls).flatMap((g) => g.cases);
  const lines = new Set([
    ...cases.map((c) => `    table.template constructor<${cppKinds(c.args)}>();`),
    ...cases.flatMap((c) => c.calls.map(({ method, args }) => `    table.template method<${cppKinds(args)}>("${cppName(method)}", OA_CALL(${cppName(method)}));`)),
  ]);
  return `class ${cls};
#define main learner_main // so a main() for trying things out does no harm
#include "${file}"
#undef main

int main() {
  return oa::serve<${cls}>("${cls}", []([[maybe_unused]] auto& table) {
${[...lines].join('\n')}
  });
}
`;
}

const CPP_MEANING = {
  'heap-use-after-free': 'this memory was already freed, for example through an old pointer, reference or iterator',
  'heap-buffer-overflow': 'this is outside the memory that was allocated',
  'stack-buffer-overflow': 'this is outside a local array',
  'global-buffer-overflow': 'this is outside a global array',
  'container-overflow': 'this is outside the elements of a container',
  'stack-use-after-return': 'a pointer or reference to a local variable outlived its function',
  'stack-use-after-scope': 'a pointer or reference to a local variable outlived its block',
  'stack-overflow': 'the recursion is too deep or never ends',
  'attempting double-free': 'the same memory was freed twice',
  SEGV: 'a null or invalid pointer was used',
};

/** One readable line out of a sanitizer or library report, or null. */
export function explainCppCrash(report, files) {
  const place = (text) => {
    for (const m of text.matchAll(/(?:^|[\s/])([\w.-]+\.\w+):(\d+)/gm)) if (files.includes(m[1])) return ` at ${m[1]}:${m[2]}`;
    return '';
  };
  const undefinedBehavior = /runtime error: (.*)/.exec(report);
  if (undefinedBehavior) return `${undefinedBehavior[1]}${place(report)}`;
  const library = /Hardening assertion .*? failed: (.*)/.exec(report) ?? /(Assertion '.*' failed)/.exec(report);
  if (library) return `${library[1]}${place(report)}`;
  const uncaught = /terminating (?:due to|with) (.*)/.exec(report) ?? /terminate called after (.*)/.exec(report);
  if (uncaught) return uncaught[1];
  const address = /AddressSanitizer: (attempting double-free|[\w-]+)/.exec(report);
  if (!address) return null;
  const freed = report.indexOf('freed by thread');
  const where = freed < 0 ? '' : place(report.slice(freed).split(/\n\s*\n/)[0]).replace(' at ', '; freed at ');
  const meaning = CPP_MEANING[address[1]];
  return `${address[1]}${place(report.slice(address.index).split(/\n\s*\n/)[0])}${meaning ? ` (${meaning}${where})` : ''}`;
}

/**
 * Each `prepare(dir, groups)` resolves to { error } or to a program:
 * { command, args, cwd, env?, explain?, crashing? }, always with `cleanup`.
 * A language that builds one program per class has `forClass(name)` instead.
 * `warnings` holds what the compiler said about code that did compile.
 */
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
    shownName: snake,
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
  cpp: {
    label: 'C++',
    ext: '.cpp',
    fileFor: (cls) => `${cls}.cpp`,
    methodName: cppName,
    // New memory is filled with 0xBE bytes, so a member that was never set
    // gives numbers close to this one.
    hint: (text) => (/-10947\d{5}\b/.test(text) ? '. Such a number usually means a variable was read before it was given a value' : ''),
    missing: 'C++ needs a compiler with C++20: clang 14, g++ 11 or newer. On a Mac: xcode-select --install',
    available: () => findCpp() !== null,
    async prepare(dir, groups) {
      const compiler = findCpp();
      const classes = [...new Set(groups.map((g) => g.className))];
      const files = readdirSync(dir);
      const absent = classes.map((c) => `${c}.cpp`).filter((f) => !files.includes(f));
      if (absent.length > 0) return { error: `${absent.join(', ')} is missing. The class must be in a file with its own name.` };
      cppPrepared += classes.length;
      const out = mkdtempSync(path.join(tmpdir(), 'oa-cpp-'));
      const cleanup = () => rmSync(out, { recursive: true, force: true });
      const tidy = (text) =>
        text
          .replaceAll(`${dir}${path.sep}`, '')
          .replace(/^(In file included from .*|\d+ (warnings?|errors?).*generated\.)\n?/gm, '')
          .trim();
      try {
        const harness = await cppHarness(compiler);
        const built = await Promise.all(
          classes.map(async (cls) => {
            const driver = path.join(out, `driver_${cls}.cpp`);
            writeFileSync(driver, cppDriver(cls, `${cls}.cpp`, groups));
            const r = await spawned(compiler.command, [...compiler.flags, ...harness, '-I', dir, driver, '-o', path.join(out, cls)]);
            if (r.status === 0) return { warnings: tidy(r.output) };
            // Compile the learner's file by itself, so that a missing bracket is
            // reported there and not in the driver that follows it.
            const alone = await spawned(compiler.command, [...compiler.flags, ...harness, '-fsyntax-only', path.join(dir, `${cls}.cpp`)]);
            return { error: tidy(alone.status !== 0 ? alone.output : r.output) || 'the compiler did not finish' };
          }),
        );
        const errors = built.flatMap((b) => b.error ?? []);
        if (errors.length > 0) {
          cleanup();
          return { error: errors.join('\n\n') };
        }
        return {
          forClass: (cls) => ({
            command: path.join(out, cls),
            args: [],
            cwd: dir,
            env: CPP_ENV,
            explain: (report) => explainCppCrash(report, files),
            crashing: (report) => /Sanitizer|runtime error:/.test(report),
          }),
          warnings: built.flatMap((b) => b.warnings || []).join('\n\n'),
          cleanup,
        };
      } catch (e) {
        cleanup();
        throw e;
      }
    },
  },
};

/** Copy a flat folder of source files. */
export function copyFiles(from, to) {
  mkdirSync(to, { recursive: true });
  for (const f of readdirSync(from, { withFileTypes: true })) if (f.isFile() && !f.name.startsWith('.')) copyFileSync(path.join(from, f.name), path.join(to, f.name));
}
