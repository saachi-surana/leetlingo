# LeetLingo Worker

Cloudflare Worker that keeps the app in sync with LeetCode (SPEC sections 3 & 6):

- Polls LeetCode's public GraphQL for new **accepted** submissions on a cron
  (every 3 hours), classifies each as `optimal` (runtime percentile ≥ 90) or
  `solved`, and queues them for the app to pull.
- Serves those rows to the app via `GET /sync-pull`, and drops them from the
  queue once the app confirms them via `POST /sync-ack`.
- Serves premium company-tagged problem lists via `GET /company-tags`, cached
  in KV for 7 days.
- Serves the full public problem catalog via `GET /problems` (title, slug,
  number, difficulty, topic tags), cached in KV for 7 days — the app mirrors it
  locally for problem search and the daily picker's candidate pool.
- Sends a daily "keep your streak" nag push (Expo Push) if you haven't solved
  anything by your notification time.
- On a LeetCode auth failure, pushes a "reconnect your session" notification
  instead of failing silently.

## Prerequisites

- A Cloudflare account (free tier is enough).
- `wrangler` CLI: `npm install` here installs it locally, or use `npx wrangler`.
- Your LeetCode username.
- **For company tags only:** a LeetCode **Premium** account (company tags are a
  premium feature) and its session cookies.

## 1. Install & configure

```bash
cd worker
npm install
cp wrangler.toml.example wrangler.toml
```

Create a KV namespace and paste the returned id into `wrangler.toml`:

```bash
npx wrangler kv namespace create LEETLINGO_KV
# → copy the printed id into [[kv_namespaces]] id = "..."
```

Set your username in `wrangler.toml` under `[vars]` (or send it via
`POST /register`).

## 2. Set secrets (never commit these)

The session cookie lives in a Wrangler secret, not KV and not the repo.

Extract the cookie from a browser logged into LeetCode:

1. Log in at https://leetcode.com.
2. Open DevTools → **Application** (Chrome) / **Storage** (Firefox) → Cookies →
   `https://leetcode.com`.
3. Copy the value of **`LEETCODE_SESSION`** (and **`csrftoken`** if you have
   Premium / want company tags).

Then:

```bash
npx wrangler secret put LEETCODE_SESSION     # paste LEETCODE_SESSION value
npx wrangler secret put LEETCODE_CSRFTOKEN   # paste csrftoken value (premium only)
```

> The session cookie expires periodically. When it does, the Worker pushes a
> "reconnect your LeetCode session" notification — re-run the `secret put`
> commands with a fresh cookie.

## 3. Deploy

```bash
npx wrangler deploy
```

## 4. Point the app at your Worker

`wrangler deploy` prints your Worker URL, e.g.
`https://leetlingo-worker.<subdomain>.workers.dev`.

In the app, open **Settings > Worker URL**, paste that base URL, and tap
**Save** (or **Sync now** to pull immediately). The app calls `GET /sync-pull`
on launch and when the Home tab regains focus (debounced to at most once every
few minutes), inserts new rows into local SQLite, then `POST /sync-ack`s the ids
it stored so they aren't served twice. Leaving the field blank disables sync.

## 5. Test with curl

Replace `<WORKER_URL>` with your deployed URL (e.g.
`https://leetlingo-worker.<subdomain>.workers.dev`).

```bash
# Register push token + config
curl -X POST <WORKER_URL>/register \
  -H 'Content-Type: application/json' \
  -d '{"leetcode_username":"your_handle","push_token":"ExponentPushToken[...]","notif_time":"20:00","timezone":"America/New_York","target_companies":["google"]}'

# Pull auto-synced rows (optionally ?since=<last submission id>)
curl <WORKER_URL>/sync-pull

# Acknowledge inserted rows so they're not served again (app does this after
# a successful local insert)
curl -X POST <WORKER_URL>/sync-ack \
  -H 'Content-Type: application/json' \
  -d '{"ids":["<leetcode_submission_id>"]}'

# Full public problem catalog (no auth; cached weekly, ?refresh=1 to force)
curl <WORKER_URL>/problems

# Company-tagged problems (premium session required)
curl '<WORKER_URL>/company-tags?company=google'

# Health check
curl <WORKER_URL>/health
```

The cron poll runs on Cloudflare's schedule; to trigger it locally during
`wrangler dev`, use the scheduled test endpoint wrangler prints, or wait for the
cron.

## ⚠️ Unverified LeetCode API assumptions

These undocumented endpoints can change without notice and are isolated in
`src/leetcode.ts`. The following could not be verified without a live deploy +
real (premium) cookie and may need adjustment on first run:

- **`submissionDetails(submissionId:)` → `runtimePercentile`** — the runtime
  percentile field name is reverse-engineered. If classification always returns
  `solved`, this field name/path is the likely culprit. Requires auth.
- **`favoriteQuestionList` company-tags query** — the premium company-tag
  schema is undocumented and gated; the query shape is a best-effort guess.
- **`question(titleSlug:)` → `difficulty` / `topicTags`** — standard
  problem-detail query, assumed but not verified here.

`recentAcSubmissionList` (the core public poll) is the stable, widely-used part.

## Free-tier notes

- The public recent-submissions query needs no auth; only company tags and
  runtime percentile need the cookie.
- Cron every 3 hours and one user stay far within Cloudflare Workers + KV free
  limits.
