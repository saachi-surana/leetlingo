# Setup

Only step 1 is required.

## 1. The app

Install Node 22.18 or newer and [Expo Go](https://expo.dev/go).

```bash
npm install
npx expo start
```

Scan the QR code with the phone's camera (iPhone) or Expo Go (Android). The phone
and computer must be on the same network; if that fails, use
`npx expo start --tunnel`. Setup is one screen: choose what you are preparing
for, and tap Start.

On an iPhone, Expo Go must have the same SDK version as the project, and be signed in to the same Expo account as the Mac (`npx expo login`). As of December 2026 the App Store has version 58 and this project is on 57: see [BLOCKED.md](BLOCKED.md), step 0.

## 2. Coding on the laptop

Install Python 3.10 or newer, or a JDK 17 or newer. For C++ on a Mac, run
`xcode-select --install`; ten of the projects have C++ starters. Then:

```bash
npm run oa list
npm run oa start file-store -- --lang python   # or java, or cpp
```

Use any project name from the list. Edit the file it names in
`practice/workspace/`, then:

```bash
npm run oa test
npm run oa finish
```

`finish` prints a code. Enter it in the app under **Practice > Enter a result
code**, and the session counts.

## 3. The Worker (LeetCode sync, backups, reminders)

You need a free Cloudflare account. Follow [worker/README.md](../worker/README.md).
In short: create the KV namespace, set `APP_TOKEN`, deploy, then enter the URL,
the token and your LeetCode username in the app's Settings and tap Save.

## 4. Claude features

They need the Worker, plus your own Claude API key, which costs money:

```bash
cd worker
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler deploy
```

Then turn on **Settings > Claude features**. Set a spending limit in the Claude
Console. Without a key, use the "Copy prompt" buttons with any chat app.

## 5. Backups without a server

**Settings > Save to a file** creates one JSON file with everything you have
practiced. Keep it in Files or iCloud Drive. **Open a file** puts it back, for
example on a new phone.

## If something is wrong

| You see | Do this |
| --- | --- |
| "The access token does not match" | Enter the token again in Settings, or set a new `APP_TOKEN` |
| Only well-known LeetCode problems appear | The full list comes from the Worker. Settings > Sync now |
| No reminders from the server | Expo Go cannot receive remote push. The phone's own daily reminder still works |
| `npm run oa` cannot find Java | macOS ships a stub. Install a real JDK, then check `java -version` |
| Changes to a lesson do not show | Run `npm run content`, or restart Expo |
