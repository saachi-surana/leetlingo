> I typed a name wrong, and used undo at once. The wrong name is still on the board, with 0 points, and it even has a rank. But careful: Dee really does have 0 points, since she got her only question wrong. She must stay.

**What should happen:** `undo` takes back the latest `addScore` and returns true, or false if there is nothing left. A player whose scores have all been taken back leaves the board. If they score again, they join as new.
