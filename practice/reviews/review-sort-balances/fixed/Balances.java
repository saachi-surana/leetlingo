import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/** Orders account balances for a report. */
class Balances {
  static List<Integer> ascending(List<Integer> balances) {
    List<Integer> sorted = new ArrayList<>(balances);
    sorted.sort(Comparator.naturalOrder());
    return sorted;
  }
}
