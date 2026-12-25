import java.util.*;

class Task4 {
  int evenPairs(List<String> words) {
    Map<Integer, Integer> seen = new HashMap<>();
    int pairs = 0;
    for (String w : words) {
      int odd = 0; // bit k is set when letter k appears an odd number of times
      for (char ch : w.toCharArray()) odd ^= 1 << (ch - 'a');
      pairs += seen.getOrDefault(odd, 0);
      seen.merge(odd, 1, Integer::sum);
    }
    return pairs;
  }
}
