import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

/** The people in each customer's profile who may pick up the parcels too. */
class Helpers {
  private final Map<String, List<String>> byCustomer = new ConcurrentHashMap<>();

  void add(String customer, String person) {
    byCustomer.computeIfAbsent(customer, c -> new CopyOnWriteArrayList<>()).add(person);
  }

  /** A copy, since each parcel changes its own list. */
  List<String> of(String customer) {
    return new CopyOnWriteArrayList<>(byCustomer.getOrDefault(customer, List.of()));
  }
}
