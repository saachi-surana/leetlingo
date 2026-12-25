import java.util.*;

/** Tracks shared expenses for a group of friends. */
class Expenses {
  private final Map<String, Integer> balances = new HashMap<>();

  /** Splits an expense evenly among the people who shared it. */
  boolean addExpense(String payer, int cents, List<String> shared) {
    if (cents < 0 || shared.isEmpty()) return false;
    int share = cents / shared.size();
    balances.put(payer, balances.getOrDefault(payer, 0) + cents);
    for (String person : shared) {
      balances.put(person, balances.getOrDefault(person, 0) - share);
    }
    return true;
  }

  /** Positive when the person is owed money. */
  int balance(String person) {
    return balances.get(person);
  }

  /** Everyone involved in at least one expense. */
  List<String> people() {
    return new ArrayList<>(balances.keySet());
  }
}
