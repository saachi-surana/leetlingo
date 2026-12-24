> The overview shows 0 minutes for Saturday, but I saw a car here in the night to Saturday, from 0:10 to 0:50. I found the 40 minutes on Friday. It is not my browser, since my colleague in Lisbon uses the same page, and hers is always right. By the way, the bill of that car was correct.

**What should happen:** `minutesOn` returns how many minutes cars were plugged in on a day, by the local time of the station. Day 0 is Monday, and day 5 is Saturday. It counts finished visits, including the time after the battery was full. If a visit goes past midnight, each day gets its own part.
