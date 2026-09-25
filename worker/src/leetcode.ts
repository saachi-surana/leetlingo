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

  // A short operation label for logs (first word after "query").
  const opName = query.trim().split(/\s+/)[1]?.split('(')[0] ?? 'query';

  const res = await fetch(graphqlUrl(env), {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
  });

  if (res.status === 401 || res.status === 403) {
    throw new LeetCodeAuthError(`LeetCode returned ${res.status}`);
  }
  if (!res.ok) {
    // Log the body on a non-2xx to see WAF/HTML blocks, not just the status.
    const errBody = await res.text();
    console.log(
      `[leetcode] ${opName} HTTP ${res.status}; body: ${errBody.slice(0, 1000)}`,
    );
    throw new Error(`LeetCode GraphQL HTTP ${res.status}`);
  }

  // Read as text first so we can log the RAW response before parsing/filtering.
  const rawText = await res.text();
  console.log(
    `[leetcode] ${opName} vars=${JSON.stringify(variables)} raw response: ${rawText.slice(0, 2000)}`,
  );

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
  console.log(`[leetcode] fetchRecentAcSubmissions username="${username}" limit=${limit}`);
  const data = await graphql<{ recentAcSubmissionList: RecentSubmission[] | null }>(
    env,
    RECENT_AC_QUERY,
    { username, limit },
  );
  const list = data.recentAcSubmissionList ?? [];
  console.log(`[leetcode] recentAcSubmissionList returned ${list.length} submissions`);
  return list;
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
// Authenticated + premium: company-tagged problems. REQUIRES premium session.
// ASSUMPTION: this uses the `favoriteQuestionList` filter by company slug. The
// premium company-tag schema is undocumented and gated; this shape is a
// best-effort guess and very likely needs adjustment against a live premium
// account. Isolated so it can be fixed in one place (SPEC section 8).
// ---------------------------------------------------------------------------

export type CompanyProblem = {
  titleSlug: string;
  title: string;
  difficulty: string;
};

const COMPANY_TAGS_QUERY = `
  query companyQuestions($company: String!, $limit: Int!) {
    favoriteQuestionList(
      favoriteSlug: $company
      filter: { positionRoleTagSlug: "", filterCombineType: ALL }
      limit: $limit
    ) {
      questions {
        titleSlug
        title
        difficulty
      }
    }
  }
`;

export async function fetchCompanyProblems(
  env: Env,
  company: string,
  limit = 100,
): Promise<CompanyProblem[]> {
  const data = await graphql<{
    favoriteQuestionList: { questions: CompanyProblem[] } | null;
  }>(env, COMPANY_TAGS_QUERY, { company, limit }, /* authenticated */ true);
  return data.favoriteQuestionList?.questions ?? [];
}
