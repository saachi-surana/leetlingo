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
- Sends a daily "keep your streak" push (Expo Push) if nothing is finished by
  your reminder time, checked every 15 minutes by a second cron. The app reports
  finished lessons via `POST /activity`. If Expo refuses the push, the next
  check tries again.
- On a LeetCode auth failure, pushes a "reconnect your session" notification, at
  most once a day. Solves still sync, but as `solved`, because the runtime
  percentile needs the cookie.

## Prerequisites

- A Cloudflare account (free tier is enough).
- `wrangler` CLI: `npm install` here installs it locally, or use `npx wrangler`.
- Your LeetCode username.
- Your LeetCode session cookie, from any account. Without it solves still sync,
  but never as `optimal`, and you get a "reconnect" push on days with new solves.
- **For company tags only:** a LeetCode **Premium** account.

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

## 2. Set the access token (required)

Every route except `/health` needs a secret that only you and your phone know.
Without it the Worker answers 503 to everything. Make a long random one:

```bash
openssl rand -hex 32
```

Copy it, then paste it when this asks:

```bash
npx wrangler secret put APP_TOKEN
```

Enter the same value in the app under **Settings > Access token**. The app keeps
it in the phone's secure storage, never in its database or in backups, and sends
it as `Authorization: Bearer <token>`.

**To rotate it** (a lost phone, or a token pasted in the wrong place): make a new
one, run the same `secret put` command, and enter it in the app. The old token
stops working as soon as the command finishes.

## 3. Set the LeetCode secrets (never commit these)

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

## 4. Deploy

```bash
npx wrangler deploy
```

### Updating a Worker you deployed earlier

`wrangler.toml` is yours, so an update does not change it. Set its cron line to:

```toml
[triggers]
crons = ["0 */3 * * *", "14,29,44,59 * * * *"]
```

Then run `npx wrangler deploy`. Copy the second entry exactly: the Worker
recognises the reminder check by that text. With only the 3-hour entry everything
still works, but the reminder can be up to 3 hours late, and one set for late in
the evening may never arrive. Solves already waiting in the old queue are moved
to the new format at the next sync.

## 5. Claude features (optional)

The app can run mock interviews, give extra hints and grade written answers
through `POST /ai`. This uses **your** Claude API key and costs money. Everything
else works without it, and every feature also has a "Copy prompt" button.

```bash
npx wrangler secret put ANTHROPIC_API_KEY   # from the Claude Console
npx wrangler deploy
```

Then turn on **Settings > Claude features** in the app. In `wrangler.toml`:

- `CLAUDE_MODEL`: defaults to `claude-opus-5-6`. Use a Claude 5 family model.
  Claude Opus 5.6 requires 30-day data retention by Anthropic.
- `AI_DAILY_CAP`: requests per UTC day, 50 by default. Failed requests count too.

Requests are limited to 40 KB. Set a spending limit in the Claude Console as
well; the cap here counts requests, not money.

## 6. Point the app at your Worker

`wrangler deploy` prints your Worker URL, e.g.
`https://leetlingo-worker.<subdomain>.workers.dev`.

In the app, open **Settings**, paste that base URL and your access token, and tap
**Save** (or **Sync now** to pull immediately). The app calls `GET /sync-pull`
on launch and when the Home tab regains focus (debounced to at most once every
few minutes), inserts new rows into local SQLite, then `POST /sync-ack`s the ids
it stored so they aren't served twice. Leaving the field blank disables sync.

## 7. Test with curl

Replace `<WORKER_URL>` and `<TOKEN>` with your deployed URL and access token (e.g.
`https://leetlingo-worker.<subdomain>.workers.dev`).

```bash
# Register push token + config
curl -H 'Authorization: Bearer <TOKEN>' -X POST <WORKER_URL>/register \
  -H 'Content-Type: application/json' \
  -d '{"leetcode_username":"your_handle","push_token":"ExponentPushToken[...]","notif_time":"20:00","timezone":"America/New_York","target_companies":["google"]}'

# Pull auto-synced rows (optionally ?since=<last submission id>)
curl -H 'Authorization: Bearer <TOKEN>' <WORKER_URL>/sync-pull

# Acknowledge inserted rows so they're not served again (app does this after
# a successful local insert)
curl -H 'Authorization: Bearer <TOKEN>' -X POST <WORKER_URL>/sync-ack \
  -H 'Content-Type: application/json' \
  -d '{"ids":["<leetcode_submission_id>"]}'

# Full public problem catalog (cached weekly, ?refresh=1 to force)
curl -H 'Authorization: Bearer <TOKEN>' <WORKER_URL>/problems

# Company-tagged problems (premium session required)
curl -H 'Authorization: Bearer <TOKEN>' '<WORKER_URL>/company-tags?company=google'

# Health check
curl <WORKER_URL>/health
```

The cron poll runs on Cloudflare's schedule; to trigger it locally during
`wrangler dev`, use the scheduled test endpoint wrangler prints, or wait for the
cron.

## 8. Test everything on your own machine

```bash
npm run worker:e2e
```

Run it from the project folder, not from `worker/`. It starts this Worker with
`wrangler dev` in a temporary folder and runs the app's own client code against
it: register, sync, acknowledge, backup, restore, the reminder and a wrong token.
LeetCode and Expo's push service are small fakes, the token is made up, and any
other address is refused. It needs no account and reads none of your config files.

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
- The two crons make about 100 runs a day. For one user that is far within the
  Workers and KV free limits. The tightest KV limits are 1,000 writes, 1,000
  deletes and 1,000 lists a day: each solve costs one write and one delete, and
  each sync one or two lists.
