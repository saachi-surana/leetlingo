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
