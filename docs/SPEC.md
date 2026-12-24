# LeetLingo: how it works

## Goal

Interview practice in small daily steps for one person who hosts it themselves.
No accounts, no social features, no ads, no payments. Everything except LeetCode
sync, cloud backup and live Claude features works offline.

## Parts

```
phone (Expo app, SQLite) --HTTPS + token--> your Cloudflare Worker --> LeetCode
        ^                                        |-> Expo push
        | result code, typed in                  '-> Claude API (optional)
laptop (npm run oa)
```

| Folder | Holds |
| --- | --- |
| `content/` | Lessons and scenarios as JSON, one file each |
| `practice/` | Laptop projects, code reviews, the runner and its Java, Python and C++ harnesses |
| `src/app/` | Screens. Five tabs: Home, Learn, Practice, Insights, Settings |
| `src/lib/` | Logic without UI: grading, plans, streaks, picks, rounds, search, games |
| `src/db/` | Numbered migrations and one module per table |
| `src/content/` | Types, loaders and the generated index |
| `worker/` | The Worker and its tests |
| `scripts/` | The check, the content build and the quant answer checks |

## Learning

- **Lessons.** Track > unit > lesson > exercise. Seven exercise kinds. A lesson
  can be left and resumed. Prerequisites lock later lessons.
- **Review.** A missed exercise or a weak design area enters a queue and comes
  back after 3 days, and again 7 days later. Two right answers in a row, each
  when due, clear it. A miss starts it over.
- **LeetCode.** Weakness per topic is `0.7 * old + 0.3 * penalty` (could not
  solve 1.0, needed hints 0.5, solved 0.2, optimal 0.05). Daily picks weigh weak
  topics, difficulty by level, and problems due for review. They are stored per
  day, so they do not change while you work.
- **Laptop projects.** `npm run oa start` copies a starter and starts a clock.
  `npm run oa test` runs every unlocked level. Finishing prints a result code
  with a checksum, which the app records once.
- **Design interviews.** Seven timed steps with hints, then a model answer and a
  six-area rubric you score yourself.
- **Rounds.** One or more timed sections with no feedback until the end. A mock
  interview is a round with sections from several tracks and one report.
- **Plan.** Only the kind, date and minutes a day are stored. The weeks are
  worked out again from what is undone every time, so missed days spread
  themselves out. The last three days have no new lessons. While a plan is
  active, it chooses Home's lessons.

- **Stories.** Your own notes for behavioral questions, with a spoken-answer
  timer. They are in your backups and are never sent to Claude.
- **Weekly review.** This week beside the same days of last week, weak skills,
  and missed questions that are still open.

## Streak

A day counts when a lesson, drill, laptop session, design session, mock or
LeetCode solve is finished. Settings can limit it to LeetCode solves. Two missed
days per calendar month are covered by freezes, by themselves. Frozen days keep
the streak but do not add to it.

Milestones in Insights measure results, such as passing four levels in time.

## Data

SQLite on the phone. `src/db/migrations.ts` is the reference; migrations are
numbered and never edited after release. A backup can also be saved to a file, without a Worker. Tables that hold your work are listed
in `BACKUP_TABLES`; a test fails if a new one is left out. The Worker token is
in secure storage only, never in SQLite or a backup.

## Worker

Every route except `/health` needs `Authorization: Bearer <APP_TOKEN>`. Without a
configured token, all of them answer 503.

| Route | Does |
| --- | --- |
| `POST /register` | Stores username, reminder time, time zone and push token |
| `GET /sync-pull`, `POST /sync-ack` | Hands over new LeetCode solves, then forgets the ones stored |
| `POST /activity` | Marks today's streak as safe, which stops the reminder |
| `GET /problems`, `GET /company-tags` | Cached problem list and company lists |
| `GET /backup`, `POST /backup` | One stored snapshot |
| `POST /ai` | Interviewer, hint and grading through the Claude API, with a size limit and daily cap |

A cron job polls LeetCode and sends the reminder.

## Rules for changes

- `npm run check` must pass.
- It must keep running in Expo Go, with at most five tabs.
- Content is original. Never copy from assessment sites, books or courses.
- Lesson ids, exercise ids and project numbers never change or get reused.
