import java.util.List;

class Task4 {
  int bestTwoShifts(List<Integer> pay, int length) {
    int n = pay.size();
    if (n < 2 * length) return 0;
    int[] total = new int[n + 1];
    for (int i = 0; i < n; i++) total[i + 1] = total[i] + pay.get(i);
    int bestFirst = Integer.MIN_VALUE;
    int best = Integer.MIN_VALUE;
    for (int end = 2 * length; end <= n; end++) {
      int middle = end - length; // the second shift is [middle, end)
      bestFirst = Math.max(bestFirst, total[middle] - total[middle - length]);
      best = Math.max(best, bestFirst + total[end] - total[middle]);
    }
    return best;
  }
}
