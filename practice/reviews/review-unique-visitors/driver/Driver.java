import java.util.ArrayList;
import java.util.List;

class Driver {
  static List<Integer> unique(List<Integer> visits) {
    return Visitors.unique(visits);
  }

  static int uniqueCount(int n) {
    List<Integer> visits = new ArrayList<>();
    for (int i = 0; i < n; i++) visits.add(i * 7);
    return Visitors.unique(visits).size();
  }
}
