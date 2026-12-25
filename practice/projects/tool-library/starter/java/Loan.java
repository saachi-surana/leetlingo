/** One tool in the hands of one member. */
record Loan(String tool, String member, int due) {
  /** 0 on the due day and before it. */
  int daysLate(int day) {
    return Math.max(0, day - due);
  }
}
