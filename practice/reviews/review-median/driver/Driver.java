import java.util.List;

class Driver {
  static int median(List<Integer> values) {
    return Stats.median(values);
  }

  /** The caller's list after asking for the median. */
  static List<Integer> listAfter(List<Integer> values) {
    Stats.median(values);
    return values;
  }
}
