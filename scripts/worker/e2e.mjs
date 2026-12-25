#!/usr/bin/env node
// Runs the real Worker on this machine, and the app's own client code against it.
//
//   npm run worker:e2e
//
// Nothing leaves the machine. The Worker runs in wrangler's local mode, in a
// temporary folder with its own config, storage and made-up secrets. LeetCode is
// a small fake server, and so is Expo's push service. Anything else the Worker
// tries to reach is refused, and fails the test. worker/wrangler.toml, .dev.vars
// and .env files are never read.

import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { startFakeServer } from './fake-server.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const worker = path.join(root, 'worker');
const wrangler = path.join(worker, 'node_modules/.bin/wrangler');
if (!existsSync(wrangler)) {
  console.error('Install the Worker first: cd worker && npm ci');
  process.exit(1);
}

const freePort = () =>
  new Promise((resolve) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });

const temp = mkdtempSync(path.join(tmpdir(), 'leetlingo-worker-'));
const session = `made-up-session-${randomBytes(8).toString('hex')}`;
const token = randomBytes(32).toString('hex');
const fake = await startFakeServer(session);
const port = await freePort();

// The schedules come from the example, so a mistake there shows up here.
const crons = /^crons = .*$/m.exec(readFileSync(path.join(worker, 'wrangler.toml.example'), 'utf8'))[0];
const compatibility = /^compatibility_date = .*$/m.exec(readFileSync(path.join(worker, 'wrangler.toml.example'), 'utf8'))[0];
writeFileSync(
  path.join(temp, 'wrangler.toml'),
  `name = "leetlingo-local-test"
main = "entry.ts"
${compatibility}
[triggers]
${crons}
[[kv_namespaces]]
binding = "LEETLINGO_KV"
id = "local-test"
[vars]
LEETCODE_GRAPHQL_URL = "${fake.url}/graphql"
LEETCODE_SESSION = "${session}"
APP_TOKEN = "${token}"
`,
);
// The Worker as it is, with every address but the fake server's cut off.
writeFileSync(
  path.join(temp, 'entry.ts'),
  `import worker from ${JSON.stringify(path.join(worker, 'src/index.ts'))};
const real = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.origin === ${JSON.stringify(fake.url)}) return real(input, init);
  return real(${JSON.stringify(`${fake.url}/outside?url=`)} + encodeURIComponent(url.href), { method: 'POST', body: init?.body as string });
}) as typeof fetch;
export default worker;
`,
);

let log = '';
const dev = spawn(wrangler, ['dev', '--local', '--test-scheduled', '--ip', '127.0.0.1', '--port', String(port), '--inspector-port', String(await freePort()), '--persist-to', path.join(temp, 'state'), '--show-interactive-dev-session=false'], {
  cwd: temp,
  detached: true, // its own group, so that its child processes stop with it
  // No account, no telemetry, and nothing written to the real home folder.
  env: { PATH: process.env.PATH, HOME: temp, CI: '1', WRANGLER_SEND_METRICS: 'false', CLOUDFLARE_CF_FETCH_ENABLED: 'false', WRANGLER_LOG_PATH: path.join(temp, 'logs') },
});
dev.stdout.on('data', (d) => (log += d));
dev.stderr.on('data', (d) => (log += d));

function cleanUp() {
  try {
    process.kill(-dev.pid);
  } catch {
    // Already stopped.
  }
  fake.stop();
  rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
process.on('SIGINT', () => {
  cleanUp();
  process.exit(130);
});

const url = `http://127.0.0.1:${port}`;
const deadline = Date.now() + 60_000;
let up = false;
while (!up && Date.now() < deadline && dev.exitCode === null) {
  up = await fetch(`${url}/health`).then((r) => r.ok, () => false);
  if (!up) await new Promise((r) => setTimeout(r, 200));
}
let code = 1;
if (up) {
  console.log(`The Worker runs at ${url}`);
  const tests = spawn(path.join(root, 'node_modules/.bin/jest'), ['--config', path.join(root, 'scripts/worker/jest.config.js'), ...process.argv.slice(2)], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, E2E_WORKER: url, E2E_FAKE: fake.url, E2E_TOKEN: token },
  });
  code = await new Promise((done) => tests.on('close', done));
}
if (code !== 0) console.error(`\n--- wrangler ---\n${log.slice(-6000)}`);
cleanUp();
process.exit(code);
