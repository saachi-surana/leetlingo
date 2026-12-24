# Decisions

One or two lines each: the decision, then the reason. Newest at the bottom.

- **SQL tests use Node's built-in `node:sqlite`** behind a small expo-sqlite adapter (`src/test/sqlite.ts`), so tests run the real SQL with no native package to install. Needs Node 22.5 or newer.
- **Attempts now go through `recordAttempt`.** The weakness and review-queue updates existed but nothing called them, so logged attempts never affected picks or reviews.
- **A solve on the same day as a struggle, or logged twice in a day, does not count as an extra clean solve.** Otherwise the Worker's copy of a solve would clear a review you had just scheduled by hand.
- **Weakness is stored under LeetCode's tag names.** "Graph Theory" is accepted as an alias of "Graph".
- **Removed `scripts/reset-project.js`**, the Expo starter script that moves or deletes `src/`. Too risky to keep next to real code.
- **`npm run check` runs its steps in parallel** to keep it under ten seconds when warm. Nothing is skipped.
- **Existing data is migrated rather than reset.** Version 3 data upgrades cleanly, so the one allowed schema reset was not needed. Only the never-released versions 1 and 2 are dropped.
- **Lesson content is loaded one file at a time**, from the start. The generated index holds only titles and order, so startup cost does not grow with content.
- **The generated content index is committed**, and the check fails if it is stale. A fresh clone typechecks without a build step.
- **Practice sets are lessons.** Problem banks and code reviews share the lesson player, streak and review instead of having their own screens.
- **Options are shuffled when shown**, so the stored position of the right answer does not matter. The validator also rejects right answers that stand out by length; the old bank had this in 32 of 42 questions, so options were reworded with every question kept.
- **A finished review session counts as a drill set** for the streak.
- **Code lines in find-the-bug are 32pt tall, not 44pt.** At 44pt a 25-line snippet no longer fits on two screens. Marked lines are repeated in text below, and tapping again undoes a mistake.
- **The accent color is no longer used for text on light backgrounds**; it failed contrast. A test checks every text and surface pair at 4.5:1.
- **Expo SQLite is enabled on web** (Metro wasm support and headers). There is no Xcode on this Mac, so the browser is how screens were checked.
- **Web builds as a single page, not static HTML.** Static rendering runs screens without a database. `npm run web:export` then `npm run web:serve` shows the app in a browser.
- **LeetCode picks are stored for the day.** They used to be redrawn on every visit to Home. Changing a setting behind them redraws them.
- **Locked lessons can still be started** after one extra tap that names what comes first.
- **Home fills the daily goal by taking turns between active tracks**, starting from a different one each day, so no track is starved.
- **Turning on reminders sets a 19:00 time.** Previously onboarding asked for permission but no time was ever set, so no reminder was scheduled.
- **Removed the animated launch screen**; it showed Expo's logo and ignored reduced motion. The app has no other custom animation.
- **Practice tests are written once per level, in a small text format**, and run against both languages by calling the class directly. A missing method gives a clear message instead of a compile error.
- **The call timer starts only after the program is ready.** Start-up counted against the learner before, and on a busy laptop looked like a hang in their code.
- **Reference solutions are validated in `npm run check`**, with unchanged projects skipped by file hash. `npm run practice:validate -- --all` reruns everything.
- **Working after the time limit still runs tests but does not change the recorded result.**
- **OA levels are hidden in the app until asked for**, because seeing level 4 early spoils the exercise.
- **The mock servers judge behavior too**: retry timing, repeated charges, requests per item. Java's HTTP client may silently repeat a GET on a broken connection, so that is allowed.
- **Result codes hold 12 characters** with a 12-bit checksum. Any single wrong character is caught.
- **Diagrams are written as rows of boxes in plain text** and drawn with ordinary views, so no drawing library is needed. Arrows may only join neighbouring boxes, which keeps them from crossing anything on a phone. A test lays out every diagram at 272 points wide.
- **Design interviews use seven steps of 45 minutes in total** and six rubric areas shared by all scenarios, so weak areas can be compared across sessions. Scores of Missed or Partly come back for review.
- **The timer in a design session counts up** against a suggested time. Running over is information, not a reason to cut someone off.
