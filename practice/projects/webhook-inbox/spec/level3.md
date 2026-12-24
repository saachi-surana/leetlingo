Deliveries can overtake each other. The `status` events of a parcel are numbered with `seq`: 1, 2, 3 and so on. Fees have no number. They count whenever they arrive.

- If the `seq` is not higher than the one you know for this parcel, the event is late. Answer 200 and leave the status alone.
- If it is exactly the next number, apply it. The first number of a parcel is 1.
- If it is higher than that, you missed something. Ask `GET /parcels/{id}`, which returns `{ "id": "P1", "seq": 5, "status": "delivered" }`. Remember this `seq` and `status` instead of those in the event. They are never older than the event.
- If that request does not answer 200, return **503** and change nothing. Parcelo will deliver the same event again later, and then it must count.
- Do not call the API when nothing is missing.
