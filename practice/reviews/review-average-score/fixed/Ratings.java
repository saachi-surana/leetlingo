import java.util.List;

/** Summary figures for a list of star ratings. */
class Ratings {
  static double average(List<Integer> ratings) {
    if (ratings.isEmpty()) return 0;
    int sum = 0;
    for (int stars : ratings) sum += stars;
    return (double) sum / ratings.size();
  }
}
