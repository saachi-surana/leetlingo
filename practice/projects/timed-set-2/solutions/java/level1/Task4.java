import java.util.*;

class Task4 {
  int longestBalanced(String days) {
    Map<Integer, Integer> firstSeen = new HashMap<>(Map.of(0, 0)); // work minus rest -> earliest position
    int balance = 0;
    int best = 0;
    for (int i = 1; i <= days.length(); i++) {
      balance += days.charAt(i - 1) == 'W' ? 1 : -1;
      Integer start = firstSeen.putIfAbsent(balance, i);
      if (start != null) best = Math.max(best, i - start);
    }
    return best;
  }
}
