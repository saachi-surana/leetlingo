# Setup

Only step 1 is required.

## 1. The app

Install Node 22.18 or newer and [Expo Go](https://expo.dev/go).

```bash
npm install
npx expo login   # needed for an iPhone
npx expo start
```

Scan the QR code with the phone's camera (iPhone) or Expo Go (Android). The phone
and computer must be on the same network; if that fails, use
`npx expo start --tunnel`. Setup is one screen: choose what you are preparing
for, and tap Start.

On an iPhone, Expo Go must have the same SDK version as the project (58, the one in the App Store), and be signed in to the same Expo account as the Mac (`npx expo login`). See [BLOCKED.md](BLOCKED.md), step 0.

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

## 6. Check that it works

Ten minutes on the phone, before you rely on it:

1. Choose what you are preparing for and tap **Start**. The first lesson opens.
2. Finish it. The streak becomes 1, and Home shows a tick for today.
3. Answer a question, close the app fully, and open it again. The lesson goes on
   where you left it.
4. **Practice > Interview timer:** start it, close the app for a minute, and
   return. The clock is still right.
5. **Settings > Save to a file**, then **Open a file**.

[PHONE_CHECK.md](PHONE_CHECK.md) has the full list. On the laptop,
`npm run check` tests everything, and `npm run worker:e2e` runs the Worker against
a fake LeetCode without any account.

## Good to know

- **No person has reviewed the lessons.** They were written with an AI and
  checked by other AI reviewers who did not see the answers. Scripts also check
  the numbers, the SQL and the code. If an answer looks wrong, it may be.
- **C++ was only run with Apple's compiler**, and covers 10 of the 36 projects.
- **`npm audit` reports warnings** in the tools that build, test and deploy. The
  Worker code that is deployed has none.
- More limits are in [RISKS.md](RISKS.md).

## If something is wrong

| You see | Do this |
| --- | --- |
| "The access token does not match" | Enter the token again in Settings, or set a new `APP_TOKEN` |
| Only well-known LeetCode problems appear | The full list comes from the Worker. Settings > Sync now |
| No reminders from the server | Expo Go cannot receive remote push. The phone's own daily reminder still works |
| `npm run oa` cannot find Java | macOS ships a stub. Install a real JDK, then check `java -version` |
| Expo complains about your Node version | Use Node 22, 24 or 26. Expo does not support odd versions such as 25 |
| `npm run check` says a solution did not finish in time | Close heavy programs and run it again. The first check after installing takes a few minutes |
| Changes to a lesson do not show | Run `npm run content`, or restart Expo |
