import java.util.List;

class Task1 {
  int longestStreak(List<Integer> steps, int goal) {
    int best = 0;
    int run = 0;
    for (int s : steps) {
      run = s >= goal ? run + 1 : 0;
      best = Math.max(best, run);
    }
    return best;
  }
}
