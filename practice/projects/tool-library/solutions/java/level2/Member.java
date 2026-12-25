/** A member as the member service knows them on one day. */
record Member(String name, String plan, boolean active) {
  boolean isPlus() {
    return plan.equals("plus");
  }

  /** How many days a new loan lasts. */
  int loanDays() {
    return isPlus() ? 14 : 7;
  }

  int maxLoans() {
    return isPlus() ? 5 : 2;
  }
}
