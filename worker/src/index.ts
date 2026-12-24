// LeetLingo Worker (SPEC sections 3 & 6). Fetch handler serves the app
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
  pending: 'pending_attempts', // auto rows awaiting /sync-pull
  companyTags: (company: string) => `company_tags:${company.toLowerCase()}`,
  nagSentOn: 'nag_sent_on', // local date the nag last fired (dedupe)
  streakSafeOn: 'streak_safe_on', // local date the app says is already counted
  problems: 'problem_catalog', // full public problem catalog (weekly refresh)
  backup: (account: string) => `backup:${account.toLowerCase()}`, // full local-data snapshot
} as const;

// Runtime percentile at/above which an accepted submission is 'optimal'
// (SPEC section 5).
const OPTIMAL_PERCENTILE = 90;

const COMPANY_TAGS_TTL_SEC = 7 * 24 * 60 * 60; // 7 days (SPEC section 6d)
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

/** "HH:MM" local time now, in the given timezone. */
function localTimeNow(timezone: string | null): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone || 'UTC',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'UTC',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
  }
}

// ---------------------------------------------------------------------------
// Expo Push (SPEC section 6e/6f). Free, no auth token required for basic sends.
// ---------------------------------------------------------------------------

async function sendExpoPush(pushToken: string, title: string, body: string): Promise<void> {
  if (!pushToken) return;
  await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ to: pushToken, title, body, sound: 'default' }),
  });
}

// ---------------------------------------------------------------------------
// Submission classification (SPEC section 5). optimal iff runtime percentile
// >= 90; otherwise solved. needed_hints / couldnt_solve are never auto-set.
// ---------------------------------------------------------------------------

async function classifySubmission(
  env: Env,
  sub: RecentSubmission,
  timezone: string | null,
): Promise<AutoAttempt> {
  const percentile = await fetchRuntimePercentile(env, sub.id); // may throw LeetCodeAuthError
  const meta = await fetchQuestionMeta(env, sub.titleSlug);
  const result: 'optimal' | 'solved' =
    percentile != null && percentile >= OPTIMAL_PERCENTILE ? 'optimal' : 'solved';

  return {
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
}

// ---------------------------------------------------------------------------
// Core poll — shared by the cron handler and callable for manual testing.
// Returns the newly classified rows (already appended to the pending queue).
// ---------------------------------------------------------------------------

async function pollNewSubmissions(env: Env): Promise<AutoAttempt[]> {
  const config = await readConfig(env);
  const username = resolveUsername(env, config);
  if (!username) return [];

  const recent = await fetchRecentAcSubmissions(env, username, 20);
  if (recent.length === 0) return [];

  const lastSeen = await env.LEETLINGO_KV.get(KV.lastSeen);

  // recent is newest-first. Take everything strictly newer than the cursor.
  const fresh: RecentSubmission[] = [];
  for (const sub of recent) {
    if (lastSeen && sub.id === lastSeen) break;
    fresh.push(sub);
  }
  if (fresh.length === 0) return [];

  // Classify oldest-first so the pending queue reads chronologically.
  const timezone = config?.timezone ?? null;
  const classified: AutoAttempt[] = [];
  for (const sub of [...fresh].reverse()) {
    classified.push(await classifySubmission(env, sub, timezone));
  }

  // Append to the pending queue for /sync-pull to serve.
  const existingRaw = await env.LEETLINGO_KV.get(KV.pending);
  const existing = existingRaw ? (JSON.parse(existingRaw) as AutoAttempt[]) : [];
  const merged = [...existing, ...classified];
  await env.LEETLINGO_KV.put(KV.pending, JSON.stringify(merged));

  // Advance the cursor to the newest submission.
  await env.LEETLINGO_KV.put(KV.lastSeen, recent[0].id);

  return classified;
}

// ---------------------------------------------------------------------------
// Daily nag (SPEC section 6e). If it is at/past notif_time locally and no
// optimal|solved submission exists for today, push once per local day.
// ---------------------------------------------------------------------------

async function maybeSendNag(env: Env, config: StoredConfig): Promise<void> {
  if (!config.push_token || !config.notif_time) return;

  const today = localDateFromTimestamp(Math.floor(Date.now() / 1000), config.timezone);
  const nowHHMM = localTimeNow(config.timezone);
  if (nowHHMM < config.notif_time) return; // not yet time today

  const alreadySent = await env.LEETLINGO_KV.get(KV.nagSentOn);
  if (alreadySent === today) return; // one nag per local day

  // A finished lesson or drill keeps the streak too, and only the app knows.
  if ((await env.LEETLINGO_KV.get(KV.streakSafeOn)) === today) return;

  const username = resolveUsername(env, config);
  if (!username) return;

  const recent = await fetchRecentAcSubmissions(env, username, 20);
  const solvedToday = recent.some(
    (s) => localDateFromTimestamp(Number(s.timestamp), config.timezone) === today,
  );
  if (solvedToday) return; // streak already safe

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
    push_token: body.push_token ?? null,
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
  await env.LEETLINGO_KV.put(KV.streakSafeOn, date, { expirationTtl: 3 * 24 * 60 * 60 });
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

  const raw = await env.LEETLINGO_KV.get(KV.pending);
  const pending = raw ? (JSON.parse(raw) as AutoAttempt[]) : [];

  let toSend = pending;
  if (since) {
    const idx = pending.findIndex((a) => a.leetcode_submission_id === since);
    if (idx >= 0) toSend = pending.slice(idx + 1);
  }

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

  const raw = await env.LEETLINGO_KV.get(KV.pending);
  const pending = raw ? (JSON.parse(raw) as AutoAttempt[]) : [];
  const ackSet = new Set(ids);
  const remaining = pending.filter((a) => !ackSet.has(a.leetcode_submission_id));

  await env.LEETLINGO_KV.put(KV.pending, JSON.stringify(remaining));
  return json({ ok: true, removed: pending.length - remaining.length });
}

// Manual poll trigger for debugging — runs the same poll the cron does, so you
// can exercise the LeetCode call on demand under `wrangler tail` instead of
// waiting for the 3-hour cron. Safe to keep: it only reads LeetCode + writes
// the same pending queue.
async function handlePoll(env: Env): Promise<Response> {
  try {
    const classified = await pollNewSubmissions(env);
    return json({ ok: true, polled: classified.length, attempts: classified });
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
      const config = await readConfig(env);
      if (config?.push_token) {
        await sendExpoPush(
          config.push_token,
          'Reconnect your LeetCode session',
          'Company-tag sync failed — your LeetCode session cookie needs refreshing.',
        );
      }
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
const MAX_BACKUP_BYTES = 5 * 1024 * 1024; // 5 MiB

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

  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(
      (async () => {
        const config = await readConfig(env);
        try {
          await pollNewSubmissions(env);
          if (config) await maybeSendNag(env, config);
        } catch (err) {
          if (err instanceof LeetCodeAuthError && config?.push_token) {
            await sendExpoPush(
              config.push_token,
              'Reconnect your LeetCode session',
              'LeetLingo could not reach your LeetCode account — your session cookie needs refreshing.',
            );
          } else {
            console.error('scheduled poll failed:', err);
          }
        }
      })(),
    );
  },
};
