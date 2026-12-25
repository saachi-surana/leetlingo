import java.util.*;

/** Tracks shared expenses for a group of friends. */
class Expenses {
  private record Expense(String payer, int cents, List<String> shared) {
    /** The first people in the list carry the cents that do not divide evenly. */
    int shareOf(int position) {
      return cents / shared.size() + (position < cents % shared.size() ? 1 : 0);
    }
  }

  private final List<Expense> expenses = new ArrayList<>();

  boolean addExpense(String payer, int cents, List<String> shared) {
    if (cents < 1 || shared.isEmpty() || new HashSet<>(shared).size() < shared.size()) return false;
    expenses.add(new Expense(payer, cents, List.copyOf(shared)));
    return true;
  }

  int balance(String person) {
    return balances().getOrDefault(person, 0);
  }

  List<String> people() {
    return new ArrayList<>(balances().keySet());
  }

  /** Everyone's balance, by name. */
  private TreeMap<String, Integer> balances() {
    TreeMap<String, Integer> out = new TreeMap<>();
    for (Expense e : expenses) {
      out.merge(e.payer, e.cents, Integer::sum);
      for (int i = 0; i < e.shared.size(); i++) out.merge(e.shared.get(i), -e.shareOf(i), Integer::sum);
    }
    return out;
  }
}
