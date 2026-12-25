/** One tool in the hands of one member. */
record Loan(String tool, String member, int due, int renewals) {
  /** 0 on the due day and before it. */
  int daysLate(int day) {
    return Math.max(0, day - due);
  }

  Loan renewed(int days) {
    return new Loan(tool, member, due + days, renewals + 1);
  }
}
