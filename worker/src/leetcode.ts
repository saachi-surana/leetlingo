// All LeetCode GraphQL access is isolated here (SPEC section 8): the public
// recent-submissions query, the authenticated runtime-percentile lookup, and
// the premium company-tags query. These undocumented endpoints can change
// without notice — keep the blast radius to this one file.
//
// !! UNVERIFIED SHAPES !! The exact response shapes below cannot be confirmed
// without a live deployment + a real (premium) session cookie. Fields flagged
// ASSUMPTION are best-effort per community reverse-engineering and may need
// tweaking against the live API. See README.md.

export type Env = {
  LEETLINGO_KV: KVNamespace;
  LEETCODE_USERNAME?: string;
  LEETCODE_GRAPHQL_URL?: string;
  LEETCODE_SESSION?: string; // secret
  LEETCODE_CSRFTOKEN?: string; // secret
  /** Secret shared with the app. Every route but /health needs it. */
  APP_TOKEN?: string;
  /** Secret. Without it the AI route answers "not configured". */
  ANTHROPIC_API_KEY?: string;
  CLAUDE_MODEL?: string;
  /** Requests to Claude per UTC day; 0 turns them off. */
  AI_DAILY_CAP?: string;
};

/** Thrown when LeetCode responds 401/403 — surfaced so callers can push a
 *  "reconnect your session" notification instead of failing silently. */
export class LeetCodeAuthError extends Error {
  constructor(message = 'LeetCode authentication failed') {
    super(message);
    this.name = 'LeetCodeAuthError';
  }
}

function graphqlUrl(env: Env): string {
  return env.LEETCODE_GRAPHQL_URL || 'https://leetcode.com/graphql';
}

/**
 * POST a GraphQL query. `authenticated` attaches the session + csrf cookies
 * (needed for runtime percentile and company tags). Throws LeetCodeAuthError
 * on 401/403 so the cron handler can notify the user.
 */
async function graphql<T>(
  env: Env,
  query: string,
  variables: Record<string, unknown>,
  authenticated = false,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    // A browser-like UA reduces the chance of being blocked by LeetCode's WAF.
    'User-Agent':
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
    Referer: 'https://leetcode.com',
  };

  if (authenticated) {
    if (!env.LEETCODE_SESSION) {
      throw new LeetCodeAuthError('LEETCODE_SESSION secret is not set');
    }
    const cookieParts = [`LEETCODE_SESSION=${env.LEETCODE_SESSION}`];
    if (env.LEETCODE_CSRFTOKEN) {
      cookieParts.push(`csrftoken=${env.LEETCODE_CSRFTOKEN}`);
      headers['x-csrftoken'] = env.LEETCODE_CSRFTOKEN;
    }
    headers['Cookie'] = cookieParts.join('; ');
  }

  const res = await fetch(graphqlUrl(env), {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
  });

  if (res.status === 401 || res.status === 403) {
    throw new LeetCodeAuthError(`LeetCode returned ${res.status}`);
  }
  if (!res.ok) {
    // Surface the status on a non-2xx (WAF/HTML blocks show up here).
    throw new Error(`LeetCode GraphQL HTTP ${res.status}`);
  }

  // Read as text first so a non-JSON body (HTML block page) can be surfaced.
  const rawText = await res.text();

  let json: { data?: T; errors?: { message: string }[] };
  try {
    json = JSON.parse(rawText) as { data?: T; errors?: { message: string }[] };
  } catch {
    // Non-JSON (e.g. an HTML block page) — surface it rather than crashing.
    throw new Error(`LeetCode GraphQL: non-JSON response (${rawText.slice(0, 200)})`);
  }
  if (json.errors?.length) {
    // Auth-expiry sometimes surfaces as a GraphQL error rather than a 401.
    const msg = json.errors.map((e) => e.message).join('; ');
    if (/auth|login|session|permission/i.test(msg)) throw new LeetCodeAuthError(msg);
    throw new Error(`LeetCode GraphQL error: ${msg}`);
  }
  if (!json.data) throw new Error('LeetCode GraphQL: empty data');
  return json.data;
}

// ---------------------------------------------------------------------------
// Public: recent accepted submissions (no auth). VERIFIED shape — this query
// is widely used and stable.
// ---------------------------------------------------------------------------

export type RecentSubmission = {
  id: string;
  title: string;
  titleSlug: string;
  timestamp: string; // unix seconds, as a string
};

const RECENT_AC_QUERY = `
  query recentAcSubmissions($username: String!, $limit: Int!) {
    recentAcSubmissionList(username: $username, limit: $limit) {
      id
      title
      titleSlug
      timestamp
    }
  }
`;

/** Fetch the user's recent ACCEPTED submissions (public, max ~20). */
export async function fetchRecentAcSubmissions(
  env: Env,
  username: string,
  limit = 20,
): Promise<RecentSubmission[]> {
  const data = await graphql<{ recentAcSubmissionList: RecentSubmission[] | null }>(
    env,
    RECENT_AC_QUERY,
    { username, limit },
  );
  return data.recentAcSubmissionList ?? [];
}

// ---------------------------------------------------------------------------
// Public: problem metadata (difficulty + topic tags) by slug. Used to enrich
// synced rows so the app has tags/difficulty without its own lookup.
// ASSUMPTION: `question(titleSlug:)` returns difficulty + topicTags — this is
// the standard problem-detail query but not verified against live here.
// ---------------------------------------------------------------------------

export type QuestionMeta = {
  difficulty: string; // 'Easy' | 'Medium' | 'Hard'
  tags: string[];
};

const QUESTION_META_QUERY = `
  query questionMeta($titleSlug: String!) {
    question(titleSlug: $titleSlug) {
      difficulty
      topicTags { name }
    }
  }
`;

export async function fetchQuestionMeta(
  env: Env,
  titleSlug: string,
): Promise<QuestionMeta | null> {
  try {
    const data = await graphql<{
      question: { difficulty: string; topicTags: { name: string }[] } | null;
    }>(env, QUESTION_META_QUERY, { titleSlug });
    if (!data.question) return null;
    return {
      difficulty: data.question.difficulty,
      tags: (data.question.topicTags ?? []).map((t) => t.name),
    };
  } catch (err) {
    // Metadata is best-effort; a failure here must not drop the submission.
    if (err instanceof LeetCodeAuthError) throw err;
    return null;
  }
}

// ---------------------------------------------------------------------------
// Public: the full problem catalog (no auth). Uses the public problemset list
// query LeetCode's own /problemset page calls — paginated, unauthenticated.
// Served to the app so it can resolve names/numbers to slugs and search
// locally. ASSUMPTION: `problemsetQuestionList` field names below match the
// public schema (frontendQuestionId, titleSlug, difficulty, topicTags,
// isPaidOnly); this is the widely-used public shape but not verified live here.
// ---------------------------------------------------------------------------

export type CatalogProblem = {
  questionFrontendId: string;
  title: string;
  titleSlug: string;
  difficulty: string; // 'Easy' | 'Medium' | 'Hard'
  paidOnly: boolean;
  topicTags: string[];
};

const PROBLEMSET_QUERY = `
  query problemsetQuestionList($categorySlug: String, $limit: Int, $skip: Int, $filters: QuestionListFilterInput) {
    problemsetQuestionList: questionList(
      categorySlug: $categorySlug
      limit: $limit
      skip: $skip
      filters: $filters
    ) {
      total: totalNum
      questions: data {
        questionFrontendId
        title
        titleSlug
        difficulty
        isPaidOnly
        topicTags { name }
      }
    }
  }
`;

type ProblemsetRow = {
  questionFrontendId: string;
  title: string;
  titleSlug: string;
  difficulty: string;
  isPaidOnly: boolean;
  topicTags: { name: string }[];
};

/**
 * Fetch the entire public problem catalog by paging through problemsetQuestionList.
 * Public (no cookie). Pages of `pageSize` until `total` is reached or a hard
 * cap, so a schema surprise can't spin forever.
 */
export async function fetchAllProblems(env: Env, pageSize = 500): Promise<CatalogProblem[]> {
  const all: CatalogProblem[] = [];
  let skip = 0;
  let total = Infinity;
  const HARD_CAP = 10000; // ~3.5k problems today; cap guards a bad `total`.

  while (skip < total && skip < HARD_CAP) {
    const data = await graphql<{
      problemsetQuestionList: { total: number; questions: ProblemsetRow[] } | null;
    }>(env, PROBLEMSET_QUERY, {
      categorySlug: '',
      limit: pageSize,
      skip,
      filters: {},
    });

    const list = data.problemsetQuestionList;
    if (!list) break;
    total = list.total ?? all.length;

    const rows = list.questions ?? [];
    for (const q of rows) {
      all.push({
        questionFrontendId: q.questionFrontendId,
        title: q.title,
        titleSlug: q.titleSlug,
        difficulty: q.difficulty,
        paidOnly: q.isPaidOnly,
        topicTags: (q.topicTags ?? []).map((t) => t.name),
      });
    }

    if (rows.length === 0) break; // no more pages, regardless of `total`
    skip += rows.length;
  }

  return all;
}

// ---------------------------------------------------------------------------
// Authenticated: runtime percentile for a submission. Needed to classify
// optimal vs solved (SPEC section 5). REQUIRES a valid session cookie.
// ASSUMPTION: `submissionDetails(submissionId:)` exposes `runtimePercentile`.
// Field name reverse-engineered from LeetCode's submission page; the exact
// name (runtimePercentile vs runtimeDistribution) is UNVERIFIED and is the
// single most likely thing to need adjustment on first live run.
// ---------------------------------------------------------------------------

const SUBMISSION_DETAILS_QUERY = `
  query submissionDetails($submissionId: Int!) {
    submissionDetails(submissionId: $submissionId) {
      runtimePercentile
      memoryPercentile
    }
  }
`;

/**
 * Runtime percentile (0-100) for an accepted submission, or null if it cannot
 * be determined. When null, the caller falls back to classifying as 'solved'.
 */
export async function fetchRuntimePercentile(
  env: Env,
  submissionId: string,
): Promise<number | null> {
  const idNum = Number(submissionId);
  if (!Number.isFinite(idNum)) return null;
  try {
    const data = await graphql<{
      submissionDetails: { runtimePercentile: number | null } | null;
    }>(env, SUBMISSION_DETAILS_QUERY, { submissionId: idNum }, /* authenticated */ true);
    return data.submissionDetails?.runtimePercentile ?? null;
  } catch (err) {
    if (err instanceof LeetCodeAuthError) throw err;
    // Non-auth failures (unknown field, etc.) degrade to 'solved' classification.
    return null;
  }
}

// ---------------------------------------------------------------------------
// Authenticated + premium: company-tagged problems. REQUIRES a premium session.
// VERIFIED shape — this query + variables were captured from leetcode.com's own
// company page network traffic (leetcode.com/company/<company>/). The key fix
// over the earlier guess: filterCombineType lives inside `filtersV2`
// (QuestionFilterInput), NOT inside `filter`, and the favoriteSlug is the
// time-windowed form "<company>-six-months" rather than the bare company name.
// ---------------------------------------------------------------------------

export type CompanyProblem = {
  titleSlug: string;
  title: string;
  difficulty: string;
};

// Default company list time window. LeetCode exposes several ("-thirty-days",
// "-three-months", "-six-months", "-all"). We standardise on "-all" so we get
// the complete company-tagged list — the shorter windows can be very sparse
// (e.g. stripe-six-months has 1 problem, stripe-all has ~11).
const COMPANY_FAVORITE_SUFFIX = '-all';

const COMPANY_TAGS_QUERY = `
  query favoriteQuestionList($favoriteSlug: String!, $filter: FavoriteQuestionFilterInput, $filtersV2: QuestionFilterInput, $searchKeyword: String, $sortBy: QuestionSortByInput, $limit: Int, $skip: Int, $version: String = "v2") {
    favoriteQuestionList(
      favoriteSlug: $favoriteSlug
      filter: $filter
      filtersV2: $filtersV2
      searchKeyword: $searchKeyword
      sortBy: $sortBy
      limit: $limit
      skip: $skip
      version: $version
    ) {
      questions {
        difficulty
        titleSlug
        title
        questionFrontendId
        paidOnly
        topicTags { name slug }
      }
      totalLength
      hasMore
    }
  }
`;

/** The filtersV2 payload LeetCode's own company page sends — all sub-filters
 *  present but empty, so nothing is narrowed. filterCombineType belongs here. */
function emptyFiltersV2(): Record<string, unknown> {
  const emptyList = (key: string) => ({ [key]: [], operator: 'IS' });
  return {
    filterCombineType: 'ALL',
    statusFilter: emptyList('questionStatuses'),
    difficultyFilter: emptyList('difficulties'),
    languageFilter: emptyList('languageSlugs'),
    topicFilter: emptyList('topicSlugs'),
    acceptanceFilter: {},
    frequencyFilter: {},
    frontendIdFilter: {},
    lastSubmittedFilter: {},
    publishedFilter: {},
    companyFilter: emptyList('companySlugs'),
    positionFilter: emptyList('positionSlugs'),
    positionLevelFilter: emptyList('positionLevelSlugs'),
    contestPointFilter: emptyList('contestPoints'),
    premiumFilter: { premiumStatus: [], operator: 'IS' },
  };
}

/** Map a bare company name (e.g. "stripe") to its favorite list slug. Accepts an
 *  already-suffixed slug unchanged so callers can override the time window. */
export function companyFavoriteSlug(company: string): string {
  const c = company.trim().toLowerCase();
  return c.includes('-') && /-(six-months|thirty-days|three-months|all)$/.test(c)
    ? c
    : `${c}${COMPANY_FAVORITE_SUFFIX}`;
}

export async function fetchCompanyProblems(
  env: Env,
  company: string,
  limit = 100,
): Promise<CompanyProblem[]> {
  const favoriteSlug = companyFavoriteSlug(company);
  const data = await graphql<{
    favoriteQuestionList: {
      questions: CompanyProblem[];
      totalLength?: number;
      hasMore?: boolean;
    } | null;
  }>(
    env,
    COMPANY_TAGS_QUERY,
    {
      favoriteSlug,
      filter: null,
      filtersV2: emptyFiltersV2(),
      searchKeyword: '',
      sortBy: { sortField: 'CUSTOM', sortOrder: 'ASCENDING' },
      skip: 0,
      limit,
      version: 'v2',
    },
    /* authenticated */ true,
  );
  return data.favoriteQuestionList?.questions ?? [];
}
