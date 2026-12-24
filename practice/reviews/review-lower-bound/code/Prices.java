/** Finds positions in a sorted price list. */
class Prices {
  static int firstAtLeast(int[] prices, int target) {
    int low = 0;
    int high = prices.length;
    while (low < high) {
      int mid = low + (high - low) / 2;
      if (prices[mid] >= target) high = mid;
      else low = mid + 1;
    }
    return low;
  }
}
