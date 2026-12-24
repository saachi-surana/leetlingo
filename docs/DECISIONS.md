# Decisions

One or two lines each: the decision, then the reason. Newest at the bottom.

- **SQL tests use Node's built-in `node:sqlite`** behind a small expo-sqlite adapter (`src/test/sqlite.ts`), so tests run the real SQL with no native package to install. Needs Node 22.5 or newer.
- **Attempts now go through `recordAttempt`.** The weakness and review-queue updates existed but nothing called them, so logged attempts never affected picks or reviews.
- **A solve on the same day as a struggle, or logged twice in a day, does not count as an extra clean solve.** Otherwise the Worker's copy of a solve would clear a review you had just scheduled by hand.
- **Weakness is stored under LeetCode's tag names.** "Graph Theory" is accepted as an alias of "Graph".
- **Removed `scripts/reset-project.js`**, the Expo starter script that moves or deletes `src/`. Too risky to keep next to real code.
- **`npm run check` runs its steps in parallel** to keep it under ten seconds when warm. Nothing is skipped.
