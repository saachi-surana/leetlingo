# Things only a phone can show

**First:** sign in to Expo on the Mac and in Expo Go, see [BLOCKED.md](BLOCKED.md), step 0.

## Passed on an iPhone

- [x] Opening the app in Expo Go
- [x] Resuming a lesson
- [x] The daily reminder
- [x] The streak going to 1

## Still to try

The code behind each item was compared with the SDK 58 docs and the native sources, but only these taps prove it. Riskiest first.

0. **Header.** Open any lesson. The first line must be below the header, and the header must not be see-through. *(New in SDK 58 on iOS 26. We switch it off.)*
1. **Backup file.** Settings → Save to a file → choose Files. Then Open a file → pick it. Expect a question with the number of records before anything is replaced. *(Share sheet and file picker cannot be tested in a browser.)*
2. **Keyboard over inputs.** Practice → Your stories → Add a story → tap the last field. The field should stay above the keyboard, and "Save story" is at the end of the page. The same in Practice → Log an attempt → pick a problem → Minutes. Then Practice → Quant practice → Make a market → Start → tap Ask. Drag the page down: the number pad should close.
3. **Typing many lines.** Practice → Your stories → Add a story → tap the last field, "What you do differently now". Type 15 short lines. The line you type should stay just above the keyboard. Then:
   - Tap into the middle of the text and add lines there. The page should not jump to the end.
   - Scroll away by hand. It should stay there, and come back at the next key.
   - Delete the lines, and switch to the emoji keyboard and back. The line should stay in view.
   - The same in a design interview's notes, and in a written answer in a lesson.
4. **Timer in the background.** Practice → Interview timer → pick a problem → 15 min → Start the clock. Lock the phone for a minute: the clock should have moved on. Close Expo Go and open it again: the interview should still be there.
5. **Tab bar and bottom of pages.** Scroll Home, Learn, Insights and Settings to the end. The last button should be fully above the tab bar. A gap of about one row below it is harmless.
6. **Back gestures.** Swipe from the left edge inside a lesson: it should go back. In a code question, scroll the code sideways: it should not go back a page. A swipe that starts in the middle of the page should do nothing.
7. **Setup again.** Settings → Run setup again → finish. You should land on Home, and a swipe from the left edge should do nothing.
8. **Large text.** iOS Settings → Accessibility → Display & Text Size → Larger Text → near the top. Look at Home, one lesson, and the mental math keypad.
9. **Overnight.** Leave the app open in the evening and return to it the next morning. Home should show the new day.
10. **Sliders.** Quant practice → Size your bets: the slider should move without the page scrolling or going back.
11. **Leaving with unsaved work.** Your stories → Add a story → type a headline → swipe from the left edge. It should ask before discarding. The same in a mock interview that has started. Saving a story must leave without a question.
12. **LeetCode page.** With a Worker: Home → a LeetCode pick → close the page with Done. A new solve should appear by itself, if the Worker has seen it.
13. **Estimates.** Quant practice → How sure are you? → type 30k and 1.5m. The keyboard should have digits and letters within reach, and "next" should jump to the second field.
14. **Plan to Home.** With an interview plan: Practice → Interview plan → Open next to LeetCode problems. Home should show, with one tab bar, and a swipe from the left edge should do nothing.
15. **Reminder without a streak.** With a streak of 0, set the reminder two minutes ahead and lock the phone. It should say "Start a streak today".
