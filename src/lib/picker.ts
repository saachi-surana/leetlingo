import { canonicalTag } from '@/constants/topics';
import { getConfig } from '@/db/config';
import { getDb, inTransaction } from '@/db/schema';
import type { SkillLevel } from '@/db/config';
import type { Difficulty } from '@/db/attempts';
import { getAllAttempts, localDateString, SOLVED_RESULTS } from '@/db/attempts';
import {
  ensureCompanyTagsSynced,
  ensureProblemsSynced,
  getAllProblems,
  getCompanyMap,
} from '@/db/problems';
import {
  DEFAULT_WEAKNESS,
  getWeaknessMap,
  seedWeaknessFromTopics,
} from '@/lib/weakness';
import {
  getAllResurfaceItems,
  getDueResurfaceItems,
  type ResurfaceItem,
} from '@/lib/spacedRepetition';

/** A problem that could be picked. `companies` is optional metadata used only
 *  for the target-company filter. */
export type PickerCandidate = {
  problem_slug: string;
  tags: string[];
  difficulty: Difficulty;
  companies?: string[];
};

/** A chosen problem plus why it was picked. */
export type DailyPick = PickerCandidate & { reason: 'resurface' | 'weakness' };

/** Relative target proportions per difficulty.
 *  Biased toward Medium for interview prep; resolved to integer quotas via
 *  largest-remainder over the requested count. */
export const DEFAULT_DIFFICULTY_MIX: Record<Difficulty, number> = {
  Easy: 0.3,
  Medium: 0.5,
  Hard: 0.2,
};

/**
 * Number of solved (optimal | solved) Medium attempts a Beginner must accrue
 * before Hard problems are unlocked. Below this a Beginner sees only Easy/Medium
 * — Hard problems on day 1 are demoralizing and off-level for a self-rated
 * beginner with no track record.
 */
export const BEGINNER_HARD_UNLOCK_THRESHOLD = 10;

/**
 * A Beginner's difficulty mix once Hard is unlocked, and an Intermediate's mix:
 * both keep Hard but at a lower weight than the default. Advanced uses
 * DEFAULT_DIFFICULTY_MIX unchanged.
 */
const BEGINNER_UNLOCKED_MIX: Record<Difficulty, number> = {
  Easy: 0.4,
  Medium: 0.5,
  Hard: 0.1,
};
const INTERMEDIATE_MIX: Record<Difficulty, number> = {
  Easy: 0.35,
  Medium: 0.5,
  Hard: 0.15,
};
/** Easy/Medium only — Hard fully excluded (Beginner below the unlock threshold). */
const NO_HARD_MIX: Record<Difficulty, number> = {
  Easy: 0.4,
  Medium: 0.6,
  Hard: 0,
};

/**
 * Choose the difficulty mix for a skill level. Beginners get no Hard until they
 * have solved at least BEGINNER_HARD_UNLOCK_THRESHOLD Medium problems, then a
 * low-Hard mix; Intermediate always includes Hard at a low weight; Advanced (and
 * null, i.e. pre-existing installs) keeps the default mix unchanged. A zero-Hard
 * mix also hard-excludes Hard from the pool in pickDaily's backfill, so the cap
 * holds even when Easy/Medium run dry.
 */
export function difficultyMixForSkill(
  skill: SkillLevel | null,
  solvedMediumCount: number,
): Record<Difficulty, number> {
  if (skill === 'Beginner') {
    return solvedMediumCount >= BEGINNER_HARD_UNLOCK_THRESHOLD
      ? BEGINNER_UNLOCKED_MIX
      : NO_HARD_MIX;
  }
  if (skill === 'Intermediate') return INTERMEDIATE_MIX;
  return DEFAULT_DIFFICULTY_MIX;
}

export type PickOptions = {
  count?: number; // default 3
  weaknessMap?: Readonly<Record<string, number>>;
  targetCompanies?: readonly string[];
  dueItems?: readonly ResurfaceItem[];
  difficultyMix?: Record<Difficulty, number>;
  rng?: () => number; // injectable for deterministic tests
};

const DIFFICULTIES: Difficulty[] = ['Easy', 'Medium', 'Hard'];

/** Mean weakness of a candidate's tags; DEFAULT_WEAKNESS when it has none or
 *  none are scored yet. Higher = weaker = more likely to be picked. */
export function candidateWeight(
  candidate: PickerCandidate,
  weaknessMap: Readonly<Record<string, number>>,
): number {
  if (candidate.tags.length === 0) return DEFAULT_WEAKNESS;
  let sum = 0;
  for (const tag of candidate.tags) sum += weaknessMap[canonicalTag(tag)] ?? DEFAULT_WEAKNESS;
  return sum / candidate.tags.length;
}

/** True when a candidate targets one of the requested companies (or no filter
 *  is active). */
export function matchesCompany(
  candidate: PickerCandidate,
  targetCompanies: readonly string[],
): boolean {
  if (targetCompanies.length === 0) return true;
  const companies = candidate.companies ?? [];
  return companies.some((c) => targetCompanies.includes(c));
}

/** Resolve fractional difficulty proportions into integer quotas summing to
 *  `count` using the largest-remainder method. */
export function difficultyQuotas(
  count: number,
  mix: Record<Difficulty, number> = DEFAULT_DIFFICULTY_MIX,
): Record<Difficulty, number> {
  const total = DIFFICULTIES.reduce((s, d) => s + Math.max(0, mix[d]), 0) || 1;
  const raw = DIFFICULTIES.map((d) => ({
    d,
    exact: (Math.max(0, mix[d]) / total) * count,
  }));
  const quotas: Record<Difficulty, number> = { Easy: 0, Medium: 0, Hard: 0 };
  let assigned = 0;
  for (const { d, exact } of raw) {
    quotas[d] = Math.floor(exact);
    assigned += quotas[d];
  }
  // Distribute the leftover to the largest fractional remainders.
  const remainders = raw
    .map(({ d, exact }) => ({ d, rem: exact - Math.floor(exact) }))
    .sort((a, b) => b.rem - a.rem);
  let leftover = count - assigned;
  for (let i = 0; leftover > 0; i = (i + 1) % remainders.length) {
    quotas[remainders[i].d] += 1;
    leftover -= 1;
  }
  return quotas;
}

/** Weighted-random pick of one item; returns its index, or -1 if empty. Pure
 *  given `rng`. */
function weightedPick(weights: number[], rng: () => number): number {
  const total = weights.reduce((s, w) => s + Math.max(0, w), 0);
  if (total <= 0) return weights.length > 0 ? Math.floor(rng() * weights.length) : -1;
  let r = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= Math.max(0, weights[i]);
    if (r < 0) return i;
  }
  return weights.length - 1;
}

/**
 * Pure daily selection:
 *   1. Due resurface items first.
 *   2. Fill the rest by weighted-random over weakness score.
 *   3. Candidates filtered by target companies (when set).
 *   4. Difficulty spread follows the mix, honouring what resurface already
 *      contributed.
 * Deterministic when `rng` is supplied. Never returns duplicate slugs.
 */
export function pickDaily(
  candidates: readonly PickerCandidate[],
  options: PickOptions = {},
): DailyPick[] {
  const {
    count = 3,
    weaknessMap = {},
    targetCompanies = [],
    dueItems = [],
    difficultyMix = DEFAULT_DIFFICULTY_MIX,
    rng = Math.random,
  } = options;

  const picks: DailyPick[] = [];
  const used = new Set<string>();

  // Step 1 — due resurface items, soonest first, up to count.
  for (const item of dueItems) {
    if (picks.length >= count) break;
    if (used.has(item.problem_slug)) continue;
    used.add(item.problem_slug);
    picks.push({
      problem_slug: item.problem_slug,
      tags: item.tags,
      difficulty: (item.difficulty as Difficulty) ?? 'Medium',
      reason: 'resurface',
    });
  }

  const remaining = count - picks.length;
  if (remaining <= 0) return picks;

  // A difficulty with a zero mix weight is fully excluded from the fill pool —
  // not merely down-weighted — so it can never be chosen, even by the backfill
  // when other buckets run dry. This is how a Beginner's Easy/Medium-only cap
  // holds (NO_HARD_MIX has Hard: 0).
  const excluded = new Set<Difficulty>(
    DIFFICULTIES.filter((d) => (difficultyMix[d] ?? 0) <= 0),
  );

  // Steps 2-3 — eligible fill pool: company-filtered, not already picked, and
  // not in an excluded difficulty.
  const pool = candidates.filter(
    (c) =>
      !used.has(c.problem_slug) &&
      matchesCompany(c, targetCompanies) &&
      !excluded.has(c.difficulty),
  );

  // Step 4 — difficulty quotas for the fill slots, minus what resurface covered.
  const quotas = difficultyQuotas(count, difficultyMix);
  for (const pick of picks) {
    if (quotas[pick.difficulty] > 0) quotas[pick.difficulty] -= 1;
  }

  const takeFrom = (bucket: PickerCandidate[]): PickerCandidate | null => {
    if (bucket.length === 0) return null;
    const weights = bucket.map((c) => candidateWeight(c, weaknessMap));
    const idx = weightedPick(weights, rng);
    if (idx < 0) return null;
    const [chosen] = bucket.splice(idx, 1);
    return chosen;
  };

  const buckets: Record<Difficulty, PickerCandidate[]> = {
    Easy: pool.filter((c) => c.difficulty === 'Easy'),
    Medium: pool.filter((c) => c.difficulty === 'Medium'),
    Hard: pool.filter((c) => c.difficulty === 'Hard'),
  };

  const pushPick = (candidate: PickerCandidate) => {
    used.add(candidate.problem_slug);
    picks.push({ ...candidate, reason: 'weakness' });
  };

  // Fill quota'd difficulties first.
  for (const difficulty of DIFFICULTIES) {
    while (quotas[difficulty] > 0 && picks.length < count) {
      const chosen = takeFrom(buckets[difficulty]);
      if (!chosen) break;
      pushPick(chosen);
      quotas[difficulty] -= 1;
    }
  }

  // Backfill any shortfall (e.g. a difficulty ran dry) from whatever remains,
  // still weighted by weakness.
  if (picks.length < count) {
    const rest = DIFFICULTIES.flatMap((d) => buckets[d]);
    while (picks.length < count) {
      const chosen = takeFrom(rest);
      if (!chosen) break;
      pushPick(chosen);
    }
  }

  return picks;
}

/** Map a cached catalog Problem to a picker candidate, tagging each with the
 *  companies that list it (from CompanyProblem via getCompanyMap) so the
 *  target-company filter works against real data. */
function catalogCandidates(
  problems: { titleSlug?: string; slug?: string; tags: string[]; difficulty: Difficulty }[],
  companyMap: Map<string, string[]> = new Map(),
): PickerCandidate[] {
  return problems
    .map((p) => {
      const slug = (p.slug ?? p.titleSlug ?? '').trim();
      return {
        problem_slug: slug,
        tags: p.tags,
        difficulty: p.difficulty,
        companies: companyMap.get(slug),
      };
    })
    .filter((c) => c.problem_slug.length > 0);
}

/**
 * Assemble inputs from the DB and return today's picks. When `candidates` is
 * omitted (or empty) the pool is drawn from the locally cached problem catalog
 * (src/db/problems.ts), refreshing it from the Worker in the background if
 * needed. Callers may still pass an explicit pool (e.g. tests, company filter).
 *
 * Day-1 seeding: with no attempt history and no scores yet, seed weakness from
 * onboarding weak_topics (treated as pre-weighted high) before picking.
 *
 * Target-company filter: when the pool is drawn from the local catalog, each
 * candidate is tagged with the companies that list it (from the CompanyProblem
 * mapping, synced from the Worker's /company-tags endpoint). The filter is only
 * applied when the pool actually carries company data, so a not-yet-synced
 * mapping falls back to weakness-only selection instead of zeroing the pool.
 */
export async function generatePicks(
  candidates?: readonly PickerCandidate[],
  today: string = localDateString(),
): Promise<DailyPick[]> {
  const config = await getConfig();
  const configuredCompanies = config?.target_companies ?? [];

  // Default the candidate pool to the local catalog. ensureProblemsSynced and
  // ensureCompanyTagsSynced are best-effort no-ops when the Worker URL is unset
  // or unreachable — the picker then falls back to resurface items only, and to
  // an untagged pool (company filter bypassed) respectively.
  let pool = candidates ?? [];
  if (pool.length === 0) {
    try {
      await ensureProblemsSynced();
      await ensureCompanyTagsSynced(configuredCompanies);
      const companyMap = await getCompanyMap(configuredCompanies);
      pool = catalogCandidates(await getAllProblems(), companyMap);
    } catch {
      pool = [];
    }
  }

  const attempts = await getAllAttempts();

  let weaknessMap = await getWeaknessMap();
  // An answered question may have scored a topic already. That one is kept.
  if (attempts.length === 0 && (config?.weak_topics.length ?? 0) > 0) {
    await seedWeaknessFromTopics(config!.weak_topics);
    weaknessMap = await getWeaknessMap();
  }

  // Difficulty mix is capped by self-rated skill level. A Beginner is held to
  // Easy/Medium until they've solved BEGINNER_HARD_UNLOCK_THRESHOLD Mediums;
  // Intermediate keeps Hard at a low weight; Advanced (and pre-existing installs
  // with a null skill_level) keeps the default mix.
  const solvedMediumCount = attempts.filter(
    (a) => a.difficulty === 'Medium' && SOLVED_RESULTS.includes(a.result),
  ).length;
  const skill = (config?.skill_level as SkillLevel | null) ?? null;
  const difficultyMix = difficultyMixForSkill(skill, solvedMediumCount);

  const dueItems = await getDueResurfaceItems(today);

  // Only apply the target-company filter when the pool actually carries company
  // metadata, so an unsynced/empty CompanyProblem mapping can't filter every
  // candidate out and leave picks silently empty. Once tags are synced this is
  // true and the configured companies narrow the pool as intended.
  const poolHasCompanyData = pool.some((c) => (c.companies?.length ?? 0) > 0);
  const targetCompanies = poolHasCompanyData ? configuredCompanies : [];

  // Something new each day. Problems in the review queue come back when due, and
  // solved ones only when nothing else is left.
  const count = config?.problems_per_day ?? 3;
  const queued = new Set((await getAllResurfaceItems()).map((i) => i.problem_slug));
  const solved = new Set(attempts.filter((a) => SOLVED_RESULTS.includes(a.result)).map((a) => a.problem_slug));
  const open = pool.filter((c) => !queued.has(c.problem_slug));
  const options = { weaknessMap, targetCompanies, difficultyMix };
  const picks = pickDaily(open.filter((c) => !solved.has(c.problem_slug)), { ...options, count, dueItems });
  if (picks.length < count) picks.push(...pickDaily(open.filter((c) => solved.has(c.problem_slug)), { ...options, count: count - picks.length }));
  return picks;
}

export type TodayPick = DailyPick & { done: boolean };

let generating: Promise<void> | null = null;

/**
 * Today's picks. Chosen once per day and stored, so the list stays put while
 * problems are ticked off. Changing a setting that affects picks clears them
 * (see setConfig).
 */
export async function getDailyPicks(today: string = localDateString()): Promise<TodayPick[]> {
  const db = await getDb();
  const read = () => db.getAllAsync<{ pick: string }>('SELECT pick FROM DailyPick WHERE date = ? ORDER BY position', today);
  let rows = await read();
  if (rows.length === 0) {
    // Home and Interview can ask at the same moment; choose only once.
    generating ??= (async () => {
      const picks = await generatePicks(undefined, today);
      await inTransaction(db, async () => {
        await db.execAsync('DELETE FROM DailyPick');
        for (const [i, p] of picks.entries())
          await db.runAsync('INSERT INTO DailyPick (date, position, pick) VALUES (?, ?, ?)', today, i, JSON.stringify(p));
      });
    })().finally(() => {
      generating = null;
    });
    await generating;
    rows = await read();
  }
  const solved = await db.getAllAsync<{ problem_slug: string }>('SELECT DISTINCT problem_slug FROM Attempt WHERE date = ?', today);
  const done = new Set(solved.map((s) => s.problem_slug));
  return rows.map((r) => {
    const pick = JSON.parse(r.pick) as DailyPick;
    return { ...pick, done: done.has(pick.problem_slug) };
  });
}
