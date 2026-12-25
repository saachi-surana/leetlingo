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
- **Every numeric quant answer has its own check** in `scripts/quant/checks.mjs`, by enumeration or exact fractions where possible, otherwise a seeded simulation that must agree within four standard errors. A numeric question without a check fails `npm run check`. This caught four wrong answers while writing.
- **The 120 problems are 12 lessons of 10**, so hints, review and progress work the same as everywhere else.
- **One extra quant lesson** ("Thinking aloud") supplies the open questions for the trader interview, making 46 lessons rather than 45.
- **The market-making game uses the sum of six dice.** The fair value is always known exactly, so the review can say which quotes were mistakes.
- **Mental math has one skill level per question type**, kept in the last result, so a backup restores it.
- **Mock rounds hold feedback back until the end** and record each answer as it is given, so closing the app loses only the summary.
- **The 30 code reviews are real files** in `practice/reviews/`, and the check proves each one: the test fails on the code shown, passes on the fix, and the app shows exactly the tested code. A test that calls the code wrongly is rejected, since it would "fail" without proving anything.
- **Five reviews have no bug**, at varying positions, and the lesson says so. Otherwise people learn to always find something.
- **Prompt exercises are self-graded** against a checklist and a strong example. Nothing calls a model.
- **The four AI-draft projects use the same runner** as the others. The flawed draft is the starter, so the usual rule that a starter must fail also proves the draft is wrong.
- **The Worker serves nothing until a token of at least 24 characters is set.** Failing closed is safer than an open backup route. The token is compared as a hash, in constant time.
- **The app sends the token only over HTTPS**, or to a local network address for testing.
- **All Worker calls go through `src/lib/workerClient.ts`**, which adds the token, a time limit and one set of error messages.
- **A synced solve that could not be saved is no longer acknowledged.** Before, any database error made the Worker delete it for good.
- **Settings now registers with the Worker** when saved. Nothing in the app called `/register` before, so server reminders never had a time or a push token.
- **Claude features use the official SDK, Claude Opus 5.6 by default**, low effort, with Anthropic's refusal fallback on. The model and a daily cap (50) are Worker settings. Failed calls count toward the cap, because they can cost money.
- **Claude's grade is advice.** The learner still picks the grade that drives review.
- **An interview with Claude is stored on the phone as it goes**, so closing the app does not lose replies already paid for.

## Phase 8

- **An interview plan stores four choices, not a schedule.** The weeks are rebuilt from what is undone, so missing a week never leaves a backlog.
- **Practice that has waited longest goes first in a week.** Otherwise a 90-minute OA never fits beside short sessions.
- **Streak freezes are automatic**, two per calendar month. A freeze is only used when it saves something. The Worker's reminder does not know about freezes and still reminds you.
- **Mock interviews and timed quant rounds share one screen.** A mock is a round with several sections, and questions never repeat across them.
- **Search shows titles at once and searches question text afterwards**, in slices, so typing stays smooth. It shows prompts only, never answers.
- **Milestones need results under real conditions** (time limits, no hints). Nothing rewards opening the app.
- **Removed five unused packages** (`expo-device`, `expo-image`, `expo-glass-effect`, `expo-symbols`, `@expo/ui`). Expo Router brings the ones it needs.

## Phase 9

- **A new phone may not overwrite a cloud backup by itself.** Automatic uploads start only after you have restored, backed up by hand, or the server says it has none. Before, the first sync on a new phone replaced the good backup with nearly nothing.
- **The bundled LeetCode list holds names and topics only**, written by hand. It is replaced as soon as a Worker answers.
- **SQL and Behavioral are tracks of their own**, so the plan's five became seven. They still sit under the same five tabs.
- **The app offers no example stories for behavioral answers**, only structure. Borrowed stories fall apart in follow-up questions.
- **Every question must stand alone**, because reviews and mocks show it without its lesson. The content check enforces it.

## Night run, December 24

- **Blind checks use a script** (`scripts/content/blind.mjs`). It exports questions without answers, and only shows the stored answers once a full set of blind answers exists. Numeric quant questions are included later in the night, since scripts prove their answers but not their wording.
- **The LeetCode list was compared with a public dataset**, not leetcode.com, which has no public list to read without its undocumented API.
- **A tap within half a second of the last one on the same button is ignored**, unless the button changed. Steppers are exempt. Answers and finished sessions are also guarded where they are saved.
- **The reminder is set for seven days ahead**, then stops. Before, only the next one was set, so skipping a day ended the reminders for good.
- **Related writes share a transaction** (an answer and its review, a finished lesson and its streak day), so closing the app cannot leave half.
- **A backup with unreadable JSON or dates is refused** before anything is replaced. One bad row could have broken a screen for good.
- **The look is study notes:** paper, ink, one blue pen, a yellow highlighter. The pen marks what you chose or reached. The highlighter marks the one thing to do next. Headings and numbers use the rounded system font on iOS.
- **Setup is one screen.** The old steps are behind "More choices". A daily reminder is offered after the first finished lesson, when it makes sense, not before.
- **Movement is under a quarter of a second, never blocks a tap, and is off with reduced motion.** `expo-haptics` was added for a small tap on answers. It is part of Expo Go.
- **A find-the-bug question accepts every line that a fair reviewer could mark.**
- **C++ is compiled as C++20 with address and undefined behavior checks.** C++20 lets the runner say "add this method" where C++17 would print a compiler error. The learner's code can be plain C++17.
- **The C++ lessons are a track of their own**, so they can be switched off.
- **The pot-odds game is not poker.** One card each, ten cards, and a stated habit for the opponent, so every decision has an exact value.
- **The SDK was not upgraded, although the App Store's Expo Go no longer opens SDK 57.** The plan forbids it. The upgrade was tested in a temporary copy instead, and is ready as `docs/sdk-58.patch`. Code that behaves differently in 58 was written to work in both.
- **Running setup again keeps earlier choices** unless something is tapped.
- **Two right answers in a row clear a review**, as the tests have always said. The README promised steps of 14 and 30 days that were never reached, so the README was changed, not the rule. Longer steps would mean more reviews a day: your call.
- **One solve is one attempt.** If you log a problem and LeetCode reports it too, the two are merged, and your word on hints wins.
- **A plan counts its weeks from the day it was made**, so practice that is due every other week gets its turn, and undone practice stays visible until Sunday.
- **Restoring a backup keeps newer synced solves.** The Worker deletes a solve once the phone has it, so replacing them would lose them for good.
- **The Worker has two schedules:** LeetCode every 3 hours, and the reminder every 15 minutes. With only the old one, late reminders never went out.
- **Going back asks first only when something would be lost:** an unsaved story, or a round that has started.

## Getting ready for the iPhone, SDK 58 (December 24)

- **The upgrade is on `sdk-58`, with exactly the versions tried overnight.** `docs/sdk-58.patch` is gone, since the branch replaces it.
- **Page headers stay solid.** SDK 58 makes them see-through on iOS 26, with the page under them. All pages here start below the header.
- **Only a swipe from the left edge goes back.** iOS 26 also accepts one from anywhere, which would fight with the sliders and with code that scrolls sideways.
- **`expo-symbols` was added.** SDK 58 no longer brings it along, and without it Android has no tab icons. It is part of Expo Go.
- **"Open" next to LeetCode in the plan closes the plan** instead of opening Home again on top of it, which left two tab bars.
- **"Save story" and "Save attempt" sit at the end of their pages, not in a footer.** With a footer the page shrinks for the keyboard, and iOS then leaves a low field hidden behind it. Without one, iOS scrolls the field into view.
- **The other phone checks needed no change.** The file, share, reminder, timer, browser and tab code was compared with the SDK 58 docs and the native sources in `node_modules`.
- **The Worker's test on this machine is a command of its own**, `npm run worker:e2e`, and not part of `npm run check`. It opens ports and needs `wrangler`, and the check should run anywhere.
- **The test wraps the Worker instead of changing it.** The wrapper sends every address except the fake LeetCode to the fake server, so no push message or Claude call can get out.
- **The `npm audit` warnings stay.** They are all in build, test and deploy tools, and the offered fix for the app would install a much older Expo.
- **The page works out where the caret is by itself.** iOS moves the page only when the keyboard changes size, and React Native does not report the caret's position. So a hidden copy of the text tells which line it is on. Used by `GrowingInput`, for every multiline field.
- **Only pages with such a field manage the space for the keyboard themselves.** The others keep iOS's own way, which already works on a phone.
- **The reminder's words follow the streak of the day it comes**, since a week is set ahead. The Worker's push keeps its old words: Expo Go cannot receive it.
