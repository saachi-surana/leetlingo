import java.util.ArrayList;
import java.util.List;

/** Removes repeated visits. */
class Visitors {
  static List<Integer> unique(List<Integer> visits) {
    List<Integer> unique = new ArrayList<>();
    for (Integer id : visits) {
      if (!unique.contains(id)) unique.add(id);
    }
    return unique;
  }
}
