import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;

/** Removes repeated visits. */
class Visitors {
  static List<Integer> unique(List<Integer> visits) {
    return new ArrayList<>(new LinkedHashSet<>(visits));
  }
}
