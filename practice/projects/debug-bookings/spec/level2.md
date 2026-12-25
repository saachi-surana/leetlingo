> I have cancelled all my meetings, but the statistics page still says that I have 60 minutes booked. When I book again, it is 120. Also, our admin typed a room name wrong when cancelling, and the whole page crashed.

**What should happen:** `minutesOf` returns the minutes a person has booked *now*. `cancel` removes the booking in that room that begins exactly at `start` and returns true, or returns false if there is none.
