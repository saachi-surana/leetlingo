# Tracks and content

How practice content is stored, authored and turned into progress.

## Data model

`Track → Unit → Lesson → Exercise`

- **Track**: `content/<track>/track.json` holds the title, blurb, order and list of units.
- **Lesson**: one JSON file in `content/<track>/<unit>/<lesson-id>.json`. It has a stable `id`, `title`, `minutes`, `order` within the unit, `version`, `prerequisites` (lesson ids), an optional `skill`, a `body` and `exercises`.
- **Exercise**: a stable `id` unique across the whole app, a `kind`, a `prompt` and an `explanation`. Types are in `src/content/types.ts`.

| Kind | Graded by |
|---|---|
| `multiple-choice` | `answer`, an index into `options` |
| `multi-select` | `answers`, every correct index |
| `numeric` | `answer` within `tolerance`. Accepts `1/6`, `16.7%`, `1,200` |
| `order-steps` | `steps` are stored in the right order; the app shuffles them |
| `short-answer` | The learner, against `modelAnswer` and `checklist` |
| `find-the-bug` | `bugLines`, 1-based. Empty means there is no bug |
| `flashcard` | The learner, after seeing `back` |

`body` is a small Markdown subset: `##` headings, paragraphs, `-` and `1.` lists, `>` notes, tables, fenced code, `**bold**`, `*italic*` and `` `code` ``. A fence tagged `diagram` holds JSON for a native diagram.

Practice sets (problem banks, code reviews) are ordinary lessons with a short body, so they share the player, streaks and review.

## Adding content

1. Add or edit a JSON file. Use a new `id`; never reuse one.
2. Bump `version` if exercises changed, so half-finished sessions restart cleanly.
3. Run `npm run content`. It rebuilds `src/content/generated/index.ts` and validates everything.

No app code changes. Metro also rebuilds the index when it starts. The index holds only titles and order; each lesson is loaded the first time it is opened.

## Progress

- Position and answers are saved to `LessonProgress` after every step, so a lesson resumes after the app closes.
- Every answer is stored in `ExerciseAttempt`, which drives accuracy by track and skill.
- A missed exercise joins `ReviewItem` and comes back after 3, 7, 14, then 30 days. Two correct answers in a row, each on or after its due date, clear it. LeetCode problems keep their own queue, `ResurfaceQueue`, with the same ladder.
- In the `dsa` track, `skill` is a LeetCode tag, so answers also nudge the weakness score behind daily picks, at half the weight of a real attempt.
- Finishing a lesson, drill set, OA level or design session writes `DailyActivity`, which keeps the streak. Single answers do not.

**Every question must stand alone.** Reviews and mock rounds show it without the
lesson and without the question before it. The content check rejects phrases such
as "in the last question".

**Name options, never count them.** They are shuffled on screen, so an explanation
may not say "the first two". In the files, spread the right answer over all
positions. The check covers both.
