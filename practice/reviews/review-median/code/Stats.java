import java.util.Collections;
import java.util.List;

/** Small statistics helpers. */
class Stats {
  static int median(List<Integer> values) {
    Collections.sort(values);
    return values.get(values.size() / 2);
  }
}
