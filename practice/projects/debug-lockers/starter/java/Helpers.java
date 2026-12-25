import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

/** The people in each customer's profile who may pick up the parcels too. */
class Helpers {
  private final Map<String, List<String>> byCustomer = new ConcurrentHashMap<>();

  void add(String customer, String person) {
    of(customer).add(person);
  }

  List<String> of(String customer) {
    return byCustomer.computeIfAbsent(customer, c -> new CopyOnWriteArrayList<>());
  }
}
