# Blocked: needs Saachi

Things the long run could not do itself, with the exact steps to take. None of
them stops the app from working: without them you have everything except LeetCode
sync, cloud backups, server reminders and the live Claude features.

## 1. Deploy the Worker (needs your Cloudflare account)

The Worker now refuses every request without a shared secret, so **an old deploy
must be updated together with the app**. All of this is tested with mocks only.

```bash
cd worker
npm install
npx wrangler login
```

First time only: copy `wrangler.toml.example` to `wrangler.toml`, run
`npx wrangler kv namespace create LEETLINGO_KV`, and paste the id it prints.

Make a token, and keep it for the last step:

```bash
openssl rand -hex 32
```

```bash
npx wrangler secret put APP_TOKEN
npx wrangler deploy
```

Check that it is protected. The first line should print 401, the second 200:

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://YOUR-WORKER.workers.dev/backup
curl -s -o /dev/null -w "%{http_code}\n" https://YOUR-WORKER.workers.dev/health
```

In the app, open **Settings**, enter the Worker URL, the token and your LeetCode
username, and tap **Save**. Details: `worker/README.md`.

## 2. Turn on the Claude features (needs an API key, costs money)

Never called for real during this run. After step 1:

```bash
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler deploy
```

Set a spending limit in the Claude Console, then turn on **Claude features** in
the app's Settings. Try one hint first. The "Copy prompt" buttons need none of this.

## 3. Try it on a real phone (needs your phone)

There is no Xcode on this Mac, so nothing ran in a simulator. Screens were checked
in a browser. Please check by hand: the tab bar and its icons, the keyboard on the
number and notes screens, notifications, the vibration on answers, secure storage of
the token, and VoiceOver. `docs/PHONE_CHECK.md` lists the exact taps, riskiest first.

## 4. Old LeetCode questions that only a live run can answer

Carried over from before this run: the field name for the runtime percentile and
the Premium company lists are undocumented. If every synced solve says "Solved" and
never "Optimal", see the notes at the end of `worker/README.md`.
