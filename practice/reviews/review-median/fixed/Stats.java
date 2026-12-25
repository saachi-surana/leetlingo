import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** Small statistics helpers. */
class Stats {
  static int median(List<Integer> values) {
    List<Integer> sorted = new ArrayList<>(values);
    Collections.sort(sorted);
    return sorted.get(sorted.size() / 2);
  }
}
