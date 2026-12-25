// LeetLingo Worker. Fetch handler serves the app
// (/register, /sync-pull, /sync-ack, /company-tags); scheduled handler polls
// LeetCode for new accepted submissions, classifies them, queues them for
// /sync-pull, and sends the daily nag push.
//
// The app pulls the pending queue via /sync-pull on launch/focus and confirms
// inserted rows via /sync-ack so they are not served twice.
//
// Every route except /health needs the shared secret; see auth.ts.

import { AiError, askClaude, MAX_AI_BYTES, parseAiRequest, spendOne } from './ai';
import { checkToken } from './auth';
import {
  fetchAllProblems,
  fetchCompanyProblems,
  fetchQuestionMeta,
  fetchRecentAcSubmissions,
  fetchRuntimePercentile,
  LeetCodeAuthError,
  type CatalogProblem,
  type Env,
  type RecentSubmission,
} from './leetcode';

// KV keys.
const KV = {
  config: 'config', // registered push token + Config
  lastSeen: 'last_seen_submission_id', // dedupe cursor for the cron poll
  pendingPrefix: 'pending:', // one key per auto row awaiting /sync-pull
  legacyPending: 'pending_attempts', // older Workers kept all rows in this one key
  companyTags: (company: string) => `company_tags:${company.toLowerCase()}`,
  nagSentOn: 'nag_sent_on', // local date the nag last fired (dedupe)
  streakSafeOn: 'streak_safe_on', // local date already counted (from the app, or a solve seen here)
  reconnectSentOn: 'reconnect_sent_on', // local date the reconnect push last went out
  reminderCronOn: 'reminder_cron_on', // UTC date the reminder cron last ran; expires
  problems: 'problem_catalog', // full public problem catalog (weekly refresh)
  backup: (account: string) => `backup:${account.toLowerCase()}`, // full local-data snapshot
} as const;

// The cron that only checks the reminder. It must match wrangler.toml exactly;
// every other cron polls LeetCode. Minute 59 makes even a 23:59 reminder
// reachable, in time zones offset by 15, 30 or 45 minutes too.
const REMINDER_CRON = '14,29,44,59 * * * *';
const REMINDER_CRON_TTL_SEC = 2 * 24 * 60 * 60;
const STREAK_SAFE_TTL_SEC = 3 * 24 * 60 * 60;

// Rows served by one /sync-pull. Each costs a KV read here and a delete on ack,
// and a Worker may make 1,000 KV calls per request. The next pull gets the rest.
const MAX_PULL = 500;

// Runtime percentile at/above which an accepted submission is 'optimal'
//.
const OPTIMAL_PERCENTILE = 90;

const COMPANY_TAGS_TTL_SEC = 7 * 24 * 60 * 60; // 7 days
const PROBLEMS_TTL_SEC = 7 * 24 * 60 * 60; // 7 days — the catalog rarely changes

type StoredConfig = {
  leetcode_username: string;
  push_token: string | null;
  target_companies: string[];
  notif_time: string | null; // "HH:MM" local
  timezone: string | null; // IANA, e.g. "America/New_York"
};

// Attempt-shaped row the app inserts locally. Mirrors src/db/attempts NewAttempt
// with source='auto' and the dedupe submission id.
type AutoAttempt = {
  problem_slug: string;
  tags: string[];
  difficulty: string;
  result: 'optimal' | 'solved';
  source: 'auto';
  time_spent_sec: number;
  hints_used: number;
  date: string; // YYYY-MM-DD (submission day, user timezone)
  leetcode_submission_id: string;
};

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function readConfig(env: Env): Promise<StoredConfig | null> {
  const raw = await env.LEETLINGO_KV.get(KV.config);
  return raw ? (JSON.parse(raw) as StoredConfig) : null;
}

/** Resolve the username to poll: registered config first, then the env var. */
function resolveUsername(env: Env, config: StoredConfig | null): string | null {
  return config?.leetcode_username || env.LEETCODE_USERNAME || null;
}

/** Local YYYY-MM-DD for a unix-seconds timestamp in the given IANA timezone. */
function localDateFromTimestamp(unixSeconds: number, timezone: string | null): string {
  const d = new Date(unixSeconds * 1000);
  try {
    // en-CA formats as YYYY-MM-DD.
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
  } catch {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
  }
}

/** "HH:MM" local time at the given moment, in the given timezone. */
function localTime(nowMs: number, timezone: string | null): string {
  const format = (timeZone: string) =>
    new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(nowMs));
  try {
    return format(timezone || 'UTC');
  } catch {
    return format('UTC');
  }
}

/** "9:00" -> "09:00", so that times compare as text. Null when it is no time. */
function normalizeTime(value: string | null): string | null {
  const match = /^\s*(\d{1,2}):(\d{2})\s*$/.exec(value ?? '');
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return null;
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

// ---------------------------------------------------------------------------
// Expo Push. Free, no auth token required for basic sends.
// ---------------------------------------------------------------------------

/** Throws unless Expo accepted the push, so callers never record a lost one as sent. */
async function sendExpoPush(pushToken: string, title: string, body: string): Promise<void> {
  if (!pushToken) return;
  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ to: pushToken, title, body, sound: 'default' }),
  });
  if (!res.ok) throw new Error(`Expo push HTTP ${res.status}`);
  // Expo answers 200 even when it refuses the message; the ticket says so.
  const reply = (await res.json().catch(() => null)) as { data?: PushTicket | PushTicket[] } | null;
  const tickets = Array.isArray(reply?.data) ? reply.data : [reply?.data];
  const refused = tickets.find((t) => t?.status === 'error');
  if (refused) throw new Error(`Expo push refused: ${refused.message ?? 'unknown error'}`);
}

type PushTicket = { status?: string; message?: string };

/** Ask for a fresh cookie, at most once per local day. Never throws. */
async function notifyReconnect(env: Env, config: StoredConfig | null, nowMs: number, body: string): Promise<void> {
  if (!config?.push_token) return;
  try {
    const today = localDateFromTimestamp(Math.floor(nowMs / 1000), config.timezone);
    const sentOn = await env.LEETLINGO_KV.get(KV.reconnectSentOn);
    if (sentOn && sentOn >= today) return;
    await sendExpoPush(config.push_token, 'Reconnect your LeetCode session', body);
    await env.LEETLINGO_KV.put(KV.reconnectSentOn, today);
  } catch (err) {
    console.error('reconnect push failed:', err);
  }
}

// ---------------------------------------------------------------------------
// Pending queue. One KV key per submission: KV has no transactions, so with a
// single shared list an ack that overlapped the cron could wipe new solves.
// ---------------------------------------------------------------------------

const pendingKey = (submissionId: string) => KV.pendingPrefix + submissionId;

/** Move rows an older Worker left under the single key to their own keys. */
async function migrateLegacyPending(env: Env): Promise<void> {
  const raw = await env.LEETLINGO_KV.get(KV.legacyPending);
  if (!raw) return;
  for (const row of JSON.parse(raw) as AutoAttempt[]) {
    await env.LEETLINGO_KV.put(pendingKey(row.leetcode_submission_id), JSON.stringify(row));
  }
  // Last, so that a failure above loses nothing.
  await env.LEETLINGO_KV.delete(KV.legacyPending);
}

/** Submission ids in the queue, oldest first (LeetCode ids only ever grow). */
async function listPendingIds(env: Env): Promise<string[]> {
  const ids: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await env.LEETLINGO_KV.list({ prefix: KV.pendingPrefix, cursor });
    ids.push(...page.keys.map((k) => k.name.slice(KV.pendingPrefix.length)));
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  // KV lists keys as text, which puts "10" before "9".
  return ids.sort((a, b) => a.length - b.length || (a < b ? -1 : a > b ? 1 : 0));
}

// ---------------------------------------------------------------------------
// Submission classification. optimal iff runtime percentile
// >= 90; otherwise solved. needed_hints / couldnt_solve are never auto-set.
// ---------------------------------------------------------------------------

async function classifySubmission(
  env: Env,
  sub: RecentSubmission,
  timezone: string | null,
): Promise<{ row: AutoAttempt; authFailed: boolean }> {
  // A missing or expired cookie only hides the percentile. The solve still counts.
  let percentile: number | null = null;
  let authFailed = false;
  try {
    percentile = await fetchRuntimePercentile(env, sub.id);
  } catch (err) {
    if (!(err instanceof LeetCodeAuthError)) throw err;
    authFailed = true;
  }
  const meta = await fetchQuestionMeta(env, sub.titleSlug);
  const result: 'optimal' | 'solved' =
    percentile != null && percentile >= OPTIMAL_PERCENTILE ? 'optimal' : 'solved';

  const row: AutoAttempt = {
    problem_slug: sub.titleSlug,
    tags: meta?.tags ?? [],
    difficulty: meta?.difficulty ?? 'Medium',
    result,
    source: 'auto',
    time_spent_sec: 0, // LeetCode's API does not expose time spent
    hints_used: 0,
    date: localDateFromTimestamp(Number(sub.timestamp), timezone),
    leetcode_submission_id: sub.id,
  };
  return { row, authFailed };
}

// ---------------------------------------------------------------------------
// Core poll — shared by the cron handler and callable for manual testing.
// Returns the newly classified rows (already in the pending queue), and whether
// LeetCode refused the cookie while their percentiles were read.
// ---------------------------------------------------------------------------

async function pollNewSubmissions(env: Env): Promise<{ classified: AutoAttempt[]; authFailed: boolean }> {
  const config = await readConfig(env);
  const username = resolveUsername(env, config);
  if (!username) return { classified: [], authFailed: false };

  const recent = await fetchRecentAcSubmissions(env, username, 20);
  if (recent.length === 0) return { classified: [], authFailed: false };

  const lastSeen = await env.LEETLINGO_KV.get(KV.lastSeen);

  // recent is newest-first. Take everything strictly newer than the cursor.
  const fresh: RecentSubmission[] = [];
  for (const sub of recent) {
    if (lastSeen && sub.id === lastSeen) break;
    fresh.push(sub);
  }
  if (fresh.length === 0) return { classified: [], authFailed: false };

  const timezone = config?.timezone ?? null;
  const classified: AutoAttempt[] = [];
  let authFailed = false;
  for (const sub of [...fresh].reverse()) {
    const result = await classifySubmission(env, sub, timezone);
    classified.push(result.row);
    authFailed ||= result.authFailed;
  }

  // Queue for /sync-pull. If a write fails, the cursor stays put and the next
  // poll writes the same keys again.
  for (const row of classified) {
    await env.LEETLINGO_KV.put(pendingKey(row.leetcode_submission_id), JSON.stringify(row));
  }

  // Advance the cursor to the newest submission.
  await env.LEETLINGO_KV.put(KV.lastSeen, recent[0].id);

  return { classified, authFailed };
}

// ---------------------------------------------------------------------------
// Daily nag. If it is at/past notif_time locally and no
// optimal|solved submission exists for today, push once per local day.
// ---------------------------------------------------------------------------

async function maybeSendNag(env: Env, config: StoredConfig, nowMs: number): Promise<void> {
  const notifTime = normalizeTime(config.notif_time);
  if (!config.push_token || !notifTime) return;

  const today = localDateFromTimestamp(Math.floor(nowMs / 1000), config.timezone);
  if (localTime(nowMs, config.timezone) < notifTime) return; // not yet time today

  const alreadySent = await env.LEETLINGO_KV.get(KV.nagSentOn);
  // One nag per local day. A later date means the user has since flown west.
  if (alreadySent && alreadySent >= today) return;

  // A finished lesson or drill keeps the streak too, and only the app knows.
  if ((await env.LEETLINGO_KV.get(KV.streakSafeOn)) === today) return;

  const username = resolveUsername(env, config);
  if (!username) return;

  const recent = await fetchRecentAcSubmissions(env, username, 20);
  const solvedToday = recent.some(
    (s) => localDateFromTimestamp(Number(s.timestamp), config.timezone) === today,
  );
  if (solvedToday) {
    // Remember it, so that the later checks today need not ask LeetCode again.
    await env.LEETLINGO_KV.put(KV.streakSafeOn, today, { expirationTtl: STREAK_SAFE_TTL_SEC });
    return;
  }

  await sendExpoPush(
    config.push_token,
    'Keep your streak alive 🔥',
    'Nothing finished yet today. One lesson or problem keeps the streak going.',
  );
  await env.LEETLINGO_KV.put(KV.nagSentOn, today);
}

// ---------------------------------------------------------------------------
// HTTP routes
// ---------------------------------------------------------------------------

async function handleRegister(req: Request, env: Env): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);
  let body: Partial<StoredConfig>;
  try {
    body = (await req.json()) as Partial<StoredConfig>;
  } catch {
    return json({ error: 'invalid JSON' }, 400);
  }

  const username = body.leetcode_username || env.LEETCODE_USERNAME;
  if (!username) return json({ error: 'leetcode_username required' }, 400);

  const config: StoredConfig = {
    leetcode_username: username,
    // The app leaves it out when it has none, as in Expo Go. One that was
    // registered by hand then stays.
    push_token: body.push_token === undefined ? ((await readConfig(env))?.push_token ?? null) : body.push_token,
    target_companies: Array.isArray(body.target_companies) ? body.target_companies : [],
    notif_time: body.notif_time ?? null,
    timezone: body.timezone ?? null,
  };
  await env.LEETLINGO_KV.put(KV.config, JSON.stringify(config));
  return json({ ok: true });
}

// POST /activity { date } — the app has counted this local date toward the
// streak, so the reminder can stay quiet.
async function handleActivity(req: Request, env: Env): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);
  const body = (await req.json().catch(() => null)) as { date?: unknown } | null;
  const date = body?.date;
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: 'date must be YYYY-MM-DD' }, 400);
  await env.LEETLINGO_KV.put(KV.streakSafeOn, date, { expirationTtl: STREAK_SAFE_TTL_SEC });
  return json({ ok: true });
}

// POST /ai — one route for the three Claude features (see ai.ts). Checks run
// from cheapest to dearest, so a bad request never uses up the allowance.
async function handleAi(req: Request, env: Env): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);
  try {
    if (!env.ANTHROPIC_API_KEY) throw new AiError(503, 'not-configured');
    const body = await req.text();
    if (new TextEncoder().encode(body).length > MAX_AI_BYTES) throw new AiError(413, 'too-large');
    let raw: unknown;
    try {
      raw = JSON.parse(body);
    } catch {
      throw new AiError(400, 'bad-request');
    }
    const request = parseAiRequest(raw);
    const left = await spendOne(env);
    return json({ ok: true, left, result: await askClaude(env, request) });
  } catch (e) {
    if (e instanceof AiError) return json({ ok: false, reason: e.reason }, e.status);
    throw e;
  }
}

async function handleSyncPull(req: Request, env: Env): Promise<Response> {
  // NOTE: /sync-pull does NOT call LeetCode. It only serves the pending queue
  // that the CRON poll (pollNewSubmissions) fills. An empty result here means
  // the queue is empty — trigger a poll (cron, or GET /poll) to populate it.
  const url = new URL(req.url);
  const since = url.searchParams.get('since'); // last submission id the app has

  await migrateLegacyPending(env);
  let ids = await listPendingIds(env);
  if (since) ids = ids.slice(ids.indexOf(since) + 1); // an unknown id serves all
  const rows = await Promise.all(ids.slice(0, MAX_PULL).map((id) => env.LEETLINGO_KV.get(pendingKey(id))));
  // The list can lag behind a delete by a minute, so a listed row may be gone.
  const toSend = rows.filter((row) => row !== null).map((row) => JSON.parse(row) as AutoAttempt);

  return json({ attempts: toSend, count: toSend.length });
}

// POST /sync-ack — the app reports which submission ids it has successfully
// inserted locally; drop them from the pending queue so /sync-pull does not
// serve them again. Idempotent: unknown ids are ignored.
async function handleSyncAck(req: Request, env: Env): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);

  let body: { ids?: unknown };
  try {
    body = (await req.json()) as { ids?: unknown };
  } catch {
    return json({ error: 'invalid JSON' }, 400);
  }
  const ids = Array.isArray(body.ids) ? body.ids.map(String) : [];
  if (ids.length === 0) return json({ ok: true, removed: 0 });

  await migrateLegacyPending(env);
  const queued = new Set(await listPendingIds(env));
  const acked = [...new Set(ids)];
  // Delete every named id, listed or not: the list can lag behind a new row.
  await Promise.all(acked.map((id) => env.LEETLINGO_KV.delete(pendingKey(id))));
  return json({ ok: true, removed: acked.filter((id) => queued.has(id)).length });
}

// Manual poll trigger for debugging — runs the same poll the cron does, so you
// can exercise the LeetCode call on demand under `wrangler tail` instead of
// waiting for the 3-hour cron. Safe to keep: it only reads LeetCode + writes
// the same pending queue.
async function handlePoll(env: Env): Promise<Response> {
  try {
    const { classified, authFailed } = await pollNewSubmissions(env);
    return json({ ok: true, reconnect: authFailed, polled: classified.length, attempts: classified });
  } catch (err) {
    console.log(`[poll] error: ${String(err)}`);
    const reconnect = err instanceof LeetCodeAuthError;
    return json({ ok: false, reconnect, error: String(err) }, reconnect ? 502 : 500);
  }
}

// GET /problems — the full public problem catalog for the app's local search
// and the picker's candidate pool. Cached in KV for a week (it rarely changes);
// ?refresh=1 forces a re-fetch. Public data, so no auth is needed.
async function handleProblems(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const forceRefresh = url.searchParams.get('refresh') === '1';

  if (!forceRefresh) {
    const cached = await env.LEETLINGO_KV.get(KV.problems);
    if (cached) {
      const problems = JSON.parse(cached) as CatalogProblem[];
      return json({ cached: true, count: problems.length, problems });
    }
  }

  try {
    const problems = await fetchAllProblems(env);
    // Only overwrite the cache with a non-empty fetch, so a transient upstream
    // hiccup can't blow away a good catalog.
    if (problems.length > 0) {
      await env.LEETLINGO_KV.put(KV.problems, JSON.stringify(problems), {
        expirationTtl: PROBLEMS_TTL_SEC,
      });
    }
    return json({ cached: false, count: problems.length, problems });
  } catch (err) {
    // Fall back to a stale cache if we have one, rather than failing the app's
    // catalog load outright.
    const cached = await env.LEETLINGO_KV.get(KV.problems);
    if (cached) {
      const problems = JSON.parse(cached) as CatalogProblem[];
      return json({ cached: true, stale: true, count: problems.length, problems });
    }
    return json({ error: String(err) }, 502);
  }
}

async function handleCompanyTags(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const company = url.searchParams.get('company');
  if (!company) return json({ error: 'company query param required' }, 400);

  const forceRefresh = url.searchParams.get('refresh') === '1';
  const cacheKey = KV.companyTags(company);
  if (!forceRefresh) {
    const cached = await env.LEETLINGO_KV.get(cacheKey);
    if (cached) return json({ company, cached: true, problems: JSON.parse(cached) });
  }

  try {
    const problems = await fetchCompanyProblems(env, company);
    await env.LEETLINGO_KV.put(cacheKey, JSON.stringify(problems), {
      expirationTtl: COMPANY_TAGS_TTL_SEC,
    });
    return json({ company, cached: false, problems });
  } catch (err) {
    if (err instanceof LeetCodeAuthError) {
      // Best-effort: notify so the user knows to refresh the cookie.
      await notifyReconnect(
        env,
        await readConfig(env),
        Date.now(),
        'Company-tag sync failed — your LeetCode session cookie needs refreshing.',
      );
      return json({ error: 'leetcode auth failed', reconnect: true }, 502);
    }
    return json({ error: String(err) }, 502);
  }
}

// ---------------------------------------------------------------------------
// Backup / restore. Stores a full JSON snapshot of the app's local data
// (attempts, quiz attempts, topic weakness, resurface queue) in KV so a
// reinstall or data loss can be recovered. The snapshot is opaque to the Worker
// — it is stored and returned verbatim, never parsed or merged. Keyed per
// account so multiple LeetCode accounts don't clobber each other; the account is
// the app's leetcode_username, defaulting to the registered config's username,
// then a fixed 'default' bucket for single-user installs.
// ---------------------------------------------------------------------------

// Guard against a runaway payload filling KV (1 value <= 25 MiB in KV; keep well
// under). Attempts + quiz rows for a single user stay tiny in practice.
// A year of heavy use is about 3 MB. KV stores values of up to 25 MiB.
const MAX_BACKUP_BYTES = 20 * 1024 * 1024;

async function resolveBackupAccount(env: Env, url: URL): Promise<string> {
  const fromQuery = url.searchParams.get('account')?.trim();
  if (fromQuery) return fromQuery;
  const config = await readConfig(env);
  return config?.leetcode_username || 'default';
}

// POST /backup — store a snapshot verbatim. GET /backup — return the last one.
async function handleBackup(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);

  if (req.method === 'GET') {
    const account = await resolveBackupAccount(env, url);
    const raw = await env.LEETLINGO_KV.get(KV.backup(account));
    if (!raw) return json({ account, exists: false, snapshot: null });
    // Stored verbatim as an already-serialized envelope; return it parsed so the
    // app gets { exists, snapshot } uniformly.
    return json({ account, exists: true, snapshot: JSON.parse(raw) });
  }

  if (req.method === 'POST') {
    const body = await req.text();
    if (body.length > MAX_BACKUP_BYTES) {
      return json({ error: 'backup too large' }, 413);
    }
    let snapshot: unknown;
    try {
      snapshot = JSON.parse(body);
    } catch {
      return json({ error: 'invalid JSON' }, 400);
    }
    const account = await resolveBackupAccount(env, url);
    // Re-stamp a server-side saved_at so the app can show backup freshness even
    // if the client clock is off, while preserving the client payload as-is.
    const envelope = { saved_at: new Date().toISOString(), snapshot };
    await env.LEETLINGO_KV.put(KV.backup(account), JSON.stringify(envelope));
    return json({ ok: true, account, saved_at: envelope.saved_at });
  }

  return json({ error: 'method not allowed' }, 405);
}

// ---------------------------------------------------------------------------
// Cron. The reminder cron only checks the reminder; any other cron polls.
// ---------------------------------------------------------------------------

async function runScheduled(event: ScheduledEvent, env: Env): Promise<void> {
  // The planned time, so that a 23:59 run that starts late still counts for its day.
  const nowMs = event.scheduledTime ?? Date.now();
  const config = await readConfig(env);

  const onError = async (what: string, err: unknown) => {
    if (err instanceof LeetCodeAuthError) {
      await notifyReconnect(
        env,
        config,
        nowMs,
        'LeetLingo could not reach your LeetCode account — your session cookie needs refreshing.',
      );
    } else {
      console.error(`scheduled ${what} failed:`, err);
    }
  };

  let checkReminder = true;
  if (event.cron === REMINDER_CRON) {
    const utcToday = localDateFromTimestamp(Math.floor(nowMs / 1000), 'UTC');
    if ((await env.LEETLINGO_KV.get(KV.reminderCronOn)) !== utcToday) {
      await env.LEETLINGO_KV.put(KV.reminderCronOn, utcToday, { expirationTtl: REMINDER_CRON_TTL_SEC });
    }
  } else {
    try {
      const { authFailed } = await pollNewSubmissions(env);
      if (authFailed) {
        await notifyReconnect(
          env,
          config,
          nowMs,
          'Your solves still sync, but LeetLingo cannot read how fast they ran until you refresh your session cookie.',
        );
      }
    } catch (err) {
      await onError('poll', err);
    }
    // KV reads can be a minute old, so two crons a minute apart could both send
    // the reminder. Leave it to the reminder cron, unless wrangler.toml has none.
    checkReminder = (await env.LEETLINGO_KV.get(KV.reminderCronOn)) === null;
  }

  if (!config || !checkReminder) return;
  try {
    await maybeSendNag(env, config, nowMs);
  } catch (err) {
    await onError('reminder', err);
  }
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/health') return json({ ok: true });
    const access = await checkToken(req, env);
    if (access === 'not-configured') return json({ error: 'APP_TOKEN is not set on this Worker' }, 503);
    if (access === 'denied') return json({ error: 'unauthorized' }, 401);
    switch (url.pathname) {
      case '/register':
        return handleRegister(req, env);
      case '/sync-pull':
        return handleSyncPull(req, env);
      case '/sync-ack':
        return handleSyncAck(req, env);
      case '/poll':
        return handlePoll(env);
      case '/problems':
        return handleProblems(req, env);
      case '/company-tags':
        return handleCompanyTags(req, env);
      case '/backup':
        return handleBackup(req, env);
      case '/activity':
        return handleActivity(req, env);
      case '/ai':
        return handleAi(req, env);
      default:
        return json({ error: 'not found' }, 404);
    }
  },

  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(runScheduled(event, env));
  },
};
