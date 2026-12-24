# LeetLingo

A Duolingo-style app for technical interview practice that you host yourself.
Short lessons on your phone, real coding on your laptop, and one streak for all
of it. It works offline, has no accounts, and keeps your data on your phone.

| Track | What you practice |
| --- | --- |
| Data structures & algorithms | Patterns from the basics to interval DP and 0-1 BFS, object-oriented design and concurrency lessons, plus daily LeetCode picks aimed at your weak topics |
| Online assessments | Four-level projects, timed sets, API integrations and bug hunts you code on your laptop in Java or Python, some also in C++ |
| System design | Building blocks, then guided 45-minute interviews with a rubric |
| SQL | Joins, NULL, window functions, indexes, and writing queries |
| Behavioral | Shaping true stories, a private story bank, and answering aloud |
| Quant trading | Probability, expected value, mental math, market making, bet sizing, pot odds and trader mocks |
| C++ for Java people | Ownership, the STL for interviews, moves and undefined behavior |
| Working with AI | Reviewing generated code, writing precise prompts, and rescuing broken projects |

Missed questions come back after 3 days, and once more a week later. An interview plan spreads
everything over the weeks you have. Mock interviews combine several timed parts
into one report.

All questions, projects and scenarios are original. Quant answers are recomputed
by a script, SQL answers are checked against a real database, and every coding task ships with solutions that pass its own tests.

## Start

You need Node 22.18 or newer and [Expo Go](https://expo.dev/go) on your phone.

```bash
npm install
npx expo start
```

On an iPhone, Expo Go must have the same SDK version as the project, and be signed in to the same Expo account as the Mac (`npx expo login`). As of December 2026 the App Store has version 58 and this project is on 57: see [docs/BLOCKED.md](docs/BLOCKED.md), step 0.

Scan the QR code. That is all you need for the lessons, drills, plans and mocks.
For coding on the laptop you also need Python 3, a JDK (17 or newer) or a C++20 compiler:

```bash
npm run oa list
```

**Optional:** your own free Cloudflare Worker adds LeetCode sync, cloud backups
and server reminders. Your own Claude API key adds a live interviewer, hints and
grading. See [docs/SETUP.md](docs/SETUP.md).

## Work on it

```bash
npm run check
```

This runs types, lint, unit tests, content checks, the laptop runner's tests,
all quant and SQL answers, and the Worker tests. Lessons are JSON files, so adding one
needs no app code: see [docs/TRACKS.md](docs/TRACKS.md).

| Read | For |
| --- | --- |
| [docs/SETUP.md](docs/SETUP.md) | Phone, laptop, Worker and Claude setup |
| [docs/SPEC.md](docs/SPEC.md) | What the app does and how it is built |
| [docs/TRACKS.md](docs/TRACKS.md) | Writing lessons, projects and scenarios |
| [docs/RISKS.md](docs/RISKS.md) | What can break, and what is not covered |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Why things are the way they are |

MIT license, see [LICENSE](LICENSE). Not affiliated with LeetCode or any
assessment company.
