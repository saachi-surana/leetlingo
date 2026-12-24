# Blocked: needs Saachi

Things the long run could not do itself, with the exact steps to take. None of
them stops the app from working: without them you have everything except LeetCode
sync, cloud backups, server reminders and the live Claude features.

## 0. Opening the app on an iPhone needs Expo SDK 58 (your decision)

The App Store's Expo Go is version 58, and each Expo Go opens only its own SDK.
This project is on SDK 57, so Expo Go will say **"Project is incompatible with
this version of Expo Go"**. An older Expo Go cannot be installed on an iPhone
without a paid Apple account. See
[Expo's page on this error](https://docs.expo.dev/troubleshooting/expo-go-version-mismatch/).

The night plan said not to upgrade the SDK, so `v2-night` stays on 57. The
upgrade was tried in a throwaway copy: the full check, expo-doctor, the iOS bundle
and a walk through every screen in a browser all pass. The only change is package
versions, saved in `docs/sdk-58.patch`. To use it, on a branch of its own:

```bash
git switch -c sdk-58 v2-night
git apply docs/sdk-58.patch
rm -rf node_modules package-lock.json
npm install
npm run check
git commit -am "Upgrade to Expo SDK 58"
```

Then sign in with your Expo account, on the Mac and in Expo Go. An iPhone only
opens projects of the account it is signed in to:

```bash
npx expo login
npx expo start
```

To go back: `git switch v2-night`, then `npm ci`.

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

If you have a `wrangler.toml` already, copy the `crons` line from the example
into it. It has a second schedule now, and without it late reminders are missed.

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
