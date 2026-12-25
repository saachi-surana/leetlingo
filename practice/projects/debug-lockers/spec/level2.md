> I opened my locker, and there were two parcels in it: mine, and one with shoes for a person I do not know. It was the Friday before the holidays, and there was a queue of couriers at both screens. My neighbour works in the station's office. According to him, half of the lockers were empty that day. He has tried it himself ten times, one parcel after the other, and it was always right.

**What should happen:** a locker never holds two parcels, and no door opens for a drop-off if the locker behind it is meant for another parcel. A station has two screens, and each works in its own thread.

- If the door jams, the drop-off returns null, and the locker is free again. In the tests of this level, only doors of lockers with exactly the size of the parcel jam.
- The two screens never handle the same parcel at the same time.
- A door can take a minute to open. A drop-off at the other screen must not wait for that.

For the tests, `jamNextDoor` makes the next door jam. `duringNextOpening` prepares a second drop-off. It runs in another thread while the next door is opening, and that door waits until the second drop-off is done. So the tests do not depend on luck. The code for this is in `Doors`, and it is right.
