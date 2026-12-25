import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** What the two screens and the office call. */
class Station {
  private final LockerBank bank;
  private final Doors doors = new Doors();
  private final Helpers helpers = new Helpers();
  private final Map<String, Parcel> parcels = new ConcurrentHashMap<>();

  Station(int small, int medium, int large) {
    bank = new LockerBank(small, medium, large);
  }

  Integer dropOff(String parcel, String customer, String size, String time) {
    if (parcels.containsKey(parcel)) return null;
    Size needed = Size.valueOf(size);
    Integer locker = bank.take(needed);
    if (locker == null) return null;
    if (!doors.open(locker)) {
      bank.release(locker, needed);
      return null;
    }

    LocalDate due = Deadlines.due(LocalDateTime.parse(time));
    parcels.put(parcel, new Parcel(parcel, customer, needed, locker, due, helpers.of(customer)));
    return locker;
  }

  Integer pickUp(String parcel, String person, String time) {
    Parcel p = parcels.get(parcel);
    if (p == null || !p.isFor(person)) return null;
    parcels.remove(parcel);
    bank.release(p.locker(), p.size());
    return Deadlines.fee(p.due(), LocalDateTime.parse(time));
  }

  /** For the tour that removes parcels nobody has picked up. */
  List<String> overdue(String time) {
    LocalDateTime now = LocalDateTime.parse(time);
    return parcels.values().stream().filter(p -> Deadlines.daysLate(p.due(), now) > 0).map(Parcel::id).sorted().toList();
  }

  Integer locker(String parcel) {
    Parcel p = parcels.get(parcel);
    return p == null ? null : p.locker();
  }

  int free(String size) {
    return bank.countFree(Size.valueOf(size));
  }

  void addHelper(String customer, String person) {
    helpers.add(customer, person);
  }

  boolean allow(String parcel, String person) {
    Parcel p = parcels.get(parcel);
    if (p == null) return false;
    p.helpers().add(person);
    return true;
  }

  void jamNextDoor() {
    doors.jamNext();
  }

  void duringNextOpening(String parcel, String customer, String size, String time) {
    doors.duringNext(() -> dropOff(parcel, customer, size, time));
  }
}
