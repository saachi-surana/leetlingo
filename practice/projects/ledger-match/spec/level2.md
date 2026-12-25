The provider settles a payment some time after you took it. A payment from 23:30 can be in the report of the next day. Finance gets two false alarms for it: one missing, one extra.

A row of the report **belongs to** a ledger entry if it has the same order and was settled from 0 up to and including **2 hours** after the time of the entry. `differences(day)` now works like this:

- Look for the row of each ledger entry of the day in the reports of that day **and the next day**.
- A row in the report of the day is extra if it belongs to no ledger entry of that day **or the day before**.
- Say nothing else about the neighbouring days. Their own runs report on them.
- A row with the right order but the wrong time does not belong to the entry. The entry can then be missing and the row extra, and you return both lines.
- Ask for each day of each source at most once per call.
