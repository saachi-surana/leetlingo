import java.util.List;

class Task1 {
  int fastestLap(List<Integer> times) {
    int best = 0;
    int bestTime = Integer.MAX_VALUE;
    int previous = 0;
    for (int i = 0; i < times.size(); i++) {
      int lap = times.get(i) - previous;
      if (lap < bestTime) {
        bestTime = lap;
        best = i + 1;
      }
      previous = times.get(i);
    }
    return best;
  }
}
