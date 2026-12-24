import java.time.LocalDate;
import java.util.List;

/** A parcel in a locker. The customer and the helpers may pick it up. */
record Parcel(String id, String customer, Size size, int locker, LocalDate due, List<String> helpers) {
  boolean isFor(String person) {
    return customer.equals(person) || helpers.contains(person);
  }
}
