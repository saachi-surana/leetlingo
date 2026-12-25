import java.util.*;

class Task4 {
  int countPairs(List<Integer> temps, int gap) {
    Map<Integer, Integer> seen = new HashMap<>();
    int pairs = 0;
    for (int t : temps) {
      pairs += seen.getOrDefault(t - gap, 0);
      if (gap != 0) pairs += seen.getOrDefault(t + gap, 0);
      seen.merge(t, 1, Integer::sum);
    }
    return pairs;
  }
}
