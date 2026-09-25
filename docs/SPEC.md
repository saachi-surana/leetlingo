# LeetLingo — Project Spec (v2 — auto-sync)

## 1. Goal
Self-hostable, free, single-user Duolingo-style LeetCode habit app: streaks, daily nag push notifications, adaptive problem picks, spaced repetition, interview mode, company-tag targeting, onboarding-driven personalization. No shared backend, no community/social features. Solving on LeetCode auto-updates the app — manual logging is optional, only used to flag "needed hints" or "couldn't solve."

## 2. Architecture

[Expo app on phone]  <--HTTPS-->  [Cloudflare Worker]  <--GraphQL-->  [leetcode.com]
       |                                |
 expo-sqlite (local)              Cloudflare KV
                                  (config + push token)
                                        |
                                  Cron Trigger (daily, e.g. every few hours)
                                        |
                          fetch new accepted submissions
                                        |
                          push new Attempt rows to app (see 6b)
                                        |
                                  Expo Push API (free)

- Worker cron polls LeetCode's public GraphQL for the user's recent accepted submissions on a schedule, diffs against what's already recorded, and is the PRIMARY source of Attempt rows (auto: result = 'optimal' or 'solved' based on runtime percentile).
- App's local Log screen is SECONDARY/optional: only used to downgrade or annotate an attempt as 'needed_hints' or 'couldnt_solve' — data LeetCode's API never exposes.
- No user accounts, no shared DB, no community feed — each deploy is one person's Worker + KV namespace.

## 3. Repo structure (Expo Router — routes must live in src/app/)

src/
  app/
    _layout.tsx            root navigator
    onboarding/             first-run wizard (one screen per step), writes to Config
      index.tsx             dream company
      weak-spots.tsx          topic multi-select
      motivation.tsx          motivation + interview date
      commitment.tsx          problems/day slider
      notifications.tsx       enable reminders
    index.tsx               Home — streak, today's 3 picks, weekly ring
    log.tsx                 optional manual log — outcome override only (needed_hints / couldnt_solve), or full manual entry as fallback
    interview.tsx            timer + hints mode
    insights.tsx             topic/difficulty/outcome breakdown (pie chart)
    settings.tsx             username, companies, notif time, cookie status, re-run onboarding
  db/
    schema.ts               expo-sqlite tables + migrations
    attempts.ts              Attempt CRUD (result enum: optimal | solved | needed_hints | couldnt_solve)
    config.ts                Config CRUD (from onboarding)
  lib/
    weakness.ts              weakness score calc
    spacedRepetition.ts      resurface schedule
    picker.ts                daily 3-problem selection
    leetcodePublic.ts        public GraphQL client (matchedUser, recent submissions, tags)
    workerClient.ts          calls to your own deployed Worker (register, sync-pull, company-tags)
  notifications/
    schedule.ts              local notification scheduling + push token registration
worker/
  src/index.ts               fetch handler (register, sync, company-tags) + scheduled handler (cron poll)
  wrangler.toml.example
  README.md
docs/
  SPEC.md
  SETUP.md
  RISKS.md
LICENSE (MIT)

## 4. Data model (expo-sqlite)

Attempt
  id TEXT PRIMARY KEY
  problem_slug TEXT
  tags TEXT                -- JSON array
  difficulty TEXT           -- Easy | Medium | Hard
  result TEXT                -- optimal | solved | needed_hints | couldnt_solve
  source TEXT                 -- 'auto' | 'manual'  (NEW: track provenance)
  time_spent_sec INTEGER
  hints_used INTEGER
  date TEXT                    -- ISO date
  leetcode_submission_id TEXT NULL  -- dedupe key for auto-synced rows

TopicWeakness  (unchanged)
ResurfaceQueue (unchanged)

Config
  leetcode_username TEXT
  target_companies TEXT       -- JSON array, from onboarding dream-company step
  weak_topics TEXT              -- JSON array, from onboarding weak-spots step
  motivation TEXT                 -- from onboarding motivation step
  interview_date TEXT NULL
  problems_per_day INTEGER
  notif_time TEXT
  timezone TEXT
  push_token TEXT
  onboarding_complete INTEGER   -- 0/1

## 5. Core logic

Auto-classification (Worker, on each new synced submission):
  optimal  = accepted AND runtime_percentile >= 90
  solved   = accepted AND runtime_percentile < 90
  (needed_hints / couldnt_solve are NEVER auto-set — manual only)

Weakness score (unchanged formula): 0.7*prev + 0.3*penalty
  penalty: couldnt_solve=1.0, needed_hints=0.5, solved=0.2, optimal=0.05

Spaced repetition (unchanged): applies to needed_hints/couldnt_solve only, since those are the only manually-flagged struggle signals.

Daily picker (unchanged 4-step logic), now also seeded by onboarding weak_topics on day 1 before real attempt history exists.

Streak logic (unchanged): day counts if >=1 attempt with result in (optimal, solved) that day, local timezone.

## 6. Worker responsibilities
a. POST /register — store push token + full Config (from onboarding) in KV.
b. Cron (every few hours): call LeetCode public GraphQL for recent accepted submissions by username, diff against last-seen submission id (stored in KV), insert new Attempt rows via a sync-pull endpoint the app calls on open, classify optimal/solved by runtime percentile.
c. GET /sync-pull — app calls on launch/foreground; returns any new auto-Attempt rows since last sync, app inserts them locally.
d. GET /company-tags?company=X — cookie-based, cached weekly in KV.
e. Daily nag: if zero (optimal|solved) attempts today by notif_time, push via Expo Push API.
f. On LeetCode auth failure: push "reconnect your LeetCode session" instead of failing silently.

## 7. Build order (revised)
1. [DONE] src/db (schema, Attempt CRUD) + basic log.tsx + index.tsx streak. Verified working with real data.
2. Onboarding wizard (src/app/onboarding/*) writing to Config — needed before picker/personalization means anything.
3. src/lib/weakness.ts + picker.ts + insights.tsx, seeded by onboarding weak_topics.
4. src/lib/spacedRepetition.ts.
5. worker/: KV setup, /register, cron poll of LeetCode public API, /sync-pull, classify optimal/solved, Expo Push nag.
6. App-side: call /sync-pull on launch/foreground, insert auto rows, mark source='auto'. Rework log.tsx to be the optional override screen (needed_hints/couldnt_solve) rather than the primary entry point.
7. Company-tag endpoint (cookie-based) wired into picker filter.
8. src/app/interview.tsx timer UI.
9. Local notification scheduling (client-side reminders as fallback/supplement to Worker push).
10. Self-host packaging: wrangler.toml.example, .env.example, docs/SETUP.md, MIT license.

## 8. Known risks / open items
- Undocumented LeetCode endpoint for company tags AND runtime percentile can break without notice — isolate in one function each.
- Session cookie expires periodically — needs manual refresh + failure notification.
- No App Store distribution without $99/yr Apple account — Expo Go / internal EAS builds only; personal-team signed builds expire ~7 days.
- Auto-sync polling interval is a tradeoff: too frequent wastes free-tier cron/requests (still nowhere near limits at 1 user), too infrequent delays streak updates after solving — start with every 2-4 hours.
- Community feed and paywall/monetization screens seen in reference screenshots are explicitly OUT of scope.
