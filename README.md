# LeetLingo

A self-hostable, single-user, Duolingo-style habit tracker for LeetCode:
streaks, daily reminders, adaptive problem picks, spaced repetition, an
interview timer, and company-tag targeting. Local-first — your data lives in
on-device SQLite. Solving on LeetCode auto-updates the app; manual logging is
optional, only for flagging "needed hints" or "couldn't solve."

No accounts, no shared backend, no community feed. Each deploy is one person's
Expo app plus their own free Cloudflare Worker.

## How it fits together

```
[Expo app on phone]  <--HTTPS-->  [your Cloudflare Worker]  <--GraphQL-->  [leetcode.com]
   expo-sqlite (local)                Cloudflare KV + cron
```

- The **app** owns your history, streak, picks, and reminders locally.
- The **Worker** polls LeetCode for new accepted submissions, classifies them
  (`optimal` / `solved`), and queues them for the app to pull. It also sends the
  daily "keep your streak" push.

## Docs

- [`docs/SPEC.md`](docs/SPEC.md) — full product + architecture spec.
- [`worker/README.md`](worker/README.md) — deploy your own Worker end to end
  (cookies, KV, secrets, deploy).

## Run the app yourself

Prerequisites: Node 18+, the [Expo](https://docs.expo.dev/) toolchain, and the
[Expo Go](https://expo.dev/go) app on your phone (or an iOS/Android simulator).

```bash
npm install
npx expo start
```

Open the project in Expo Go (scan the QR code) or a simulator, then:

1. Complete the **onboarding wizard** (dream company, weak spots, motivation /
   interview date, daily commitment, notifications).
2. Deploy your Worker following [`worker/README.md`](worker/README.md).
3. In the app, open **Settings** and paste your deployed **Worker URL**, then
   tap **Save** (or **Sync now**). Auto-synced solves start flowing in.
4. Optionally set a **Daily reminder time** in Settings for a local nudge.

Lint and typecheck:

```bash
npx expo lint
npx tsc --noEmit
```

### App-side configuration

All runtime configuration the app needs is entered in-app (Settings > Worker URL
and reminder time; the onboarding wizard covers the rest) and stored in local
SQLite — there is no app-side `.env` to fill in. The only build-time value,
`extra.eas.projectId` in `app.json`, is created for you by EAS and is not a
secret. See [`.env.example`](.env.example) for the (empty) app-side surface and
a pointer to the Worker's own secrets.

## Notes

- **Expo Go** runs the app for daily use. Local notifications work there; remote
  push tokens do not (that's fine — the Worker push covers remote, and the app
  degrades gracefully).
- No App Store distribution without a paid Apple account — use Expo Go or an
  internal EAS build.

## License

MIT — see [`LICENSE`](LICENSE).
