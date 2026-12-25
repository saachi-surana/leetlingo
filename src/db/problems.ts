// Local mirror of the public LeetCode problem catalog. Populated from the
// Worker's GET /problems endpoint and stored in SQLite for fast offline search
// and to feed the daily picker a real candidate pool. This is pure cache: it
// can be dropped and re-fetched at any time.

import type { Difficulty } from '@/db/attempts';
import { starterProblems } from '@/content/starterProblems';
import { getDb, inTransaction } from '@/db/schema';
import { getDeviceState, setDeviceState } from '@/db/sessions';
import { callWorker, workerBase } from '@/lib/workerClient';

export type Problem = {
  slug: string;
  frontend_id: string | null;
  title: string;
  difficulty: Difficulty;
  tags: string[];
  paid_only: boolean;
};

type ProblemRow = {
  slug: string;
  frontend_id: string | null;
  title: string;
  difficulty: string;
  tags: string; // JSON string
  paid_only: number;
};

/** Shape the Worker's /problems endpoint returns per problem. */
type WorkerProblem = {
  questionFrontendId?: string;
  title?: string;
  titleSlug?: string;
  difficulty?: string;
  paidOnly?: boolean;
  topicTags?: string[];
};

type ProblemsResponse = { problems?: WorkerProblem[]; count?: number };

// Re-fetch the catalog at most this often; it changes rarely (a handful of new
// problems per week). The last success is stored, or every start of the app
// would download and rewrite thousands of rows.
const REFRESH_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const FETCHED_AT = 'catalog-fetched-at';
// The last try, successful or not, so that a failing Worker is not asked again
// and again. A new start of the app tries again.
let lastFetchAt = 0;
let inFlight: Promise<number> | null = null;

const VALID: Difficulty[] = ['Easy', 'Medium', 'Hard'];
function normDifficulty(v: string | undefined): Difficulty {
  return v && (VALID as string[]).includes(v) ? (v as Difficulty) : 'Medium';
}

function toProblem(row: ProblemRow): Problem {
  let tags: string[] = [];
  try {
    const parsed = JSON.parse(row.tags);
    if (Array.isArray(parsed)) tags = parsed as string[];
  } catch {
    tags = [];
  }
  return {
    slug: row.slug,
    frontend_id: row.frontend_id,
    title: row.title,
    difficulty: normDifficulty(row.difficulty),
    tags,
    paid_only: row.paid_only === 1,
  };
}

/** Number of problems currently cached locally. */
export async function getProblemCount(): Promise<number> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM Problem');
  return row?.n ?? 0;
}

/**
 * Ensure the local catalog is populated. Fetches from the Worker when the table
 * is empty or the refresh interval has elapsed. Without a reachable Worker, what
 * is cached stays, and an empty table gets the bundled starter list.
 * Concurrent calls share one in-flight fetch. Returns the number of rows stored.
 */
export async function ensureProblemsSynced(force = false): Promise<number> {
  const count = await getProblemCount();
  const last = Math.max(lastFetchAt, (await getDeviceState<number>(FETCHED_AT)) ?? 0);
  const fresh = Date.now() - last < REFRESH_INTERVAL_MS;
  if (!force && count > 0 && fresh) return count;

  if (inFlight) return inFlight;
  inFlight = fetchAndStore()
    .catch(async (err) => {
      const kept = await storeStarterList();
      if (force) throw err; // the user asked, so say what is wrong
      return kept;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/** Fill an empty table with the bundled list. The full one replaces it later. */
async function storeStarterList(): Promise<number> {
  const count = await getProblemCount();
  if (count > 0) return count;
  const list = starterProblems();
  await replaceAll(list);
  return list.length;
}

async function fetchAndStore(): Promise<number> {
  if (!(await workerBase())) return storeStarterList(); // nothing to fetch from

  // Mark up front so a slow/failing Worker still throttles retries.
  lastFetchAt = Date.now();

  const payload = await callWorker<ProblemsResponse>('/problems', { timeoutMs: 60_000 });
  const problems = Array.isArray(payload.problems) ? payload.problems : [];
  if (problems.length === 0) return storeStarterList(); // don't wipe on empty

  await replaceAll(problems);
  await setDeviceState(FETCHED_AT, Date.now());
  return problems.length;
}

/** Replace the whole catalog transactionally so a partial write never leaves a
 *  half-populated table behind a "fresh" timestamp. */
async function replaceAll(problems: WorkerProblem[]): Promise<void> {
  const db = await getDb();
  await inTransaction(db, async () => {
    await db.execAsync('DELETE FROM Problem');
    const rows = problems.flatMap((p) => {
      const slug = p.titleSlug?.trim();
      return slug ? [[slug, p.questionFrontendId ?? null, p.title ?? slug, normDifficulty(p.difficulty), JSON.stringify(Array.isArray(p.topicTags) ? p.topicTags : []), p.paidOnly ? 1 : 0]] : [];
    });
    // Many rows at a time: an answer given meanwhile waits for this to finish.
    for (let i = 0; i < rows.length; i += 100) {
      const some = rows.slice(i, i + 100);
      await db.runAsync(
        `INSERT OR REPLACE INTO Problem (slug, frontend_id, title, difficulty, tags, paid_only) VALUES ${some.map(() => '(?, ?, ?, ?, ?, ?)').join(', ')}`,
        some.flat(),
      );
    }
  });
}

/**
 * Search the local catalog by title (substring, case-insensitive) or exact
 * frontend problem number. Ordered so a leading-word title match ("two sum")
 * outranks a mid-string one, then by problem number. Empty query returns [].
 */
export async function searchProblems(query: string, limit = 30): Promise<Problem[]> {
  const q = query.trim();
  if (!q) return [];
  const db = await getDb();

  const like = `%${q.toLowerCase()}%`;
  const prefix = `${q.toLowerCase()}%`;
  const asNumber = /^\d+$/.test(q) ? q : null;

  const rows = await db.getAllAsync<ProblemRow>(
    `SELECT * FROM Problem
       WHERE LOWER(title) LIKE ?
          OR frontend_id = ?
       ORDER BY
         CASE WHEN frontend_id = ? THEN 0
              WHEN LOWER(title) LIKE ? THEN 1
              ELSE 2 END,
         CAST(frontend_id AS INTEGER)
       LIMIT ?`,
    like,
    asNumber ?? '',
    asNumber ?? '',
    prefix,
    limit,
  );
  return rows.map(toProblem);
}

/** All cached problems as picker candidates. Excludes premium-only problems,
 *  which can't be opened without a subscription. */
export async function getAllProblems(): Promise<Problem[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<ProblemRow>(
    'SELECT * FROM Problem WHERE paid_only = 0',
  );
  return rows.map(toProblem);
}

// ---------------------------------------------------------------------------
// Company-tag mapping (LeetCode Premium company-tagged lists). Fetched per the
// user's target_companies from the Worker's GET /company-tags?company=X, stored
// in the CompanyProblem table, and used to populate the picker's company filter.
// The Worker caches its /company-tags responses in KV for 7 days, so the app
// re-pulls on the same cadence as the catalog.
// ---------------------------------------------------------------------------

type CompanyTagsResponse = {
  company?: string;
  problems?: { titleSlug?: string }[];
  reconnect?: boolean;
};

// Company tags refresh on the same weekly cadence as the catalog (the Worker's
// KV cache TTL). Keyed per-company so adding a company forces its first fetch.
const companyTagsFetchedAt: Record<string, number> = {};

/**
 * Ensure the company → problem mapping is populated for the given companies.
 * Fetches each company's tagged list from the Worker (GET /company-tags) when it
 * has never been fetched or the weekly interval has elapsed. Best-effort and
 * non-fatal: a missing Worker URL, a network error, or an auth/reconnect
 * response just leaves that company's existing mapping in place. Returns the
 * total number of (company, slug) rows now cached across all requested companies.
 */
export async function ensureCompanyTagsSynced(
  companies: readonly string[],
  force = false,
): Promise<number> {
  const base = await workerBase();
  const wanted = companies.map((c) => c.trim()).filter(Boolean);
  if (!base || wanted.length === 0) return countCompanyRows(wanted);

  for (const company of wanted) {
    const fresh = Date.now() - (companyTagsFetchedAt[company] ?? 0) < REFRESH_INTERVAL_MS;
    if (!force && fresh) continue;
    try {
      const payload = await callWorker<CompanyTagsResponse>(`/company-tags?company=${encodeURIComponent(company)}`);
      const slugs = (payload.problems ?? [])
        .map((p) => p.titleSlug?.trim())
        .filter((s): s is string => Boolean(s));
      // Only overwrite this company's mapping when we actually got slugs, so a
      // transient empty/failed response can't wipe a good cache.
      if (slugs.length > 0) {
        await replaceCompanyProblems(company, slugs);
      }
      // Mark fetched even on empty so we honour the throttle and don't hammer.
      companyTagsFetchedAt[company] = Date.now();
    } catch {
      // Keep what is cached; the next visit tries again.
    }
  }
  return countCompanyRows(wanted);
}

/** Replace one company's slug set transactionally. */
async function replaceCompanyProblems(company: string, slugs: string[]): Promise<void> {
  const db = await getDb();
  await inTransaction(db, async () => {
    await db.runAsync('DELETE FROM CompanyProblem WHERE company = ?', company);
    const stmt = await db.prepareAsync(
      'INSERT OR REPLACE INTO CompanyProblem (company, slug) VALUES (?, ?)',
    );
    try {
      for (const slug of slugs) {
        await stmt.executeAsync(company, slug);
      }
    } finally {
      await stmt.finalizeAsync();
    }
  });
}

async function countCompanyRows(companies: readonly string[]): Promise<number> {
  const db = await getDb();
  if (companies.length === 0) {
    const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM CompanyProblem');
    return row?.n ?? 0;
  }
  const placeholders = companies.map(() => '?').join(', ');
  const row = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM CompanyProblem WHERE company IN (${placeholders})`,
    ...companies,
  );
  return row?.n ?? 0;
}

/**
 * Map of problem slug → the set of requested companies that tag it. Only the
 * given companies are included. Used to populate each picker candidate's
 * `companies` field so the company filter works against real data.
 */
export async function getCompanyMap(
  companies: readonly string[],
): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  const wanted = companies.map((c) => c.trim()).filter(Boolean);
  if (wanted.length === 0) return map;
  const db = await getDb();
  const placeholders = wanted.map(() => '?').join(', ');
  const rows = await db.getAllAsync<{ company: string; slug: string }>(
    `SELECT company, slug FROM CompanyProblem WHERE company IN (${placeholders})`,
    ...wanted,
  );
  for (const { company, slug } of rows) {
    const list = map.get(slug);
    if (list) list.push(company);
    else map.set(slug, [company]);
  }
  return map;
}
