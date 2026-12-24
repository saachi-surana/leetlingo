import java.util.List;

class Task1 {
  int valleys(List<Integer> heights) {
    int count = 0;
    boolean descending = false; // the last change of height was downward
    for (int i = 1; i < heights.size(); i++) {
      int change = Integer.compare(heights.get(i), heights.get(i - 1));
      if (change > 0 && descending) count++;
      if (change != 0) descending = change < 0;
    }
    return count;
  }
}
