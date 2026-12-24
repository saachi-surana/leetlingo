class Task1 {
  int luckyTickets(int first, int last) {
    int count = 0;
    for (int t = first; t <= last; t++) if (digitSum(t / 1000) == digitSum(t % 1000)) count++;
    return count;
  }

  private static int digitSum(int n) {
    return n / 100 + n / 10 % 10 + n % 10;
  }
}
