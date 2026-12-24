/** Whole-number square root by binary search. */
class Threshold {
  static int root(int n) {
    int low = 0;
    int high = n;
    while (low < high) {
      int mid = high - (high - low) / 2;
      if ((long) mid * mid <= n) low = mid;
      else high = mid - 1;
    }
    return low;
  }
}
