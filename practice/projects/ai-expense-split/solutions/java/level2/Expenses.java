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

  List<String> settle() {
    TreeMap<String, Integer> left = balances();
    List<String> payments = new ArrayList<>();
    while (true) {
      String from = null, to = null;
      for (String p : left.keySet()) { // in order of name, so the first of equals wins
        if (from == null || left.get(p) < left.get(from)) from = p;
        if (to == null || left.get(p) > left.get(to)) to = p;
      }
      if (from == null || left.get(from) == 0) return payments;
      int amount = Math.min(-left.get(from), left.get(to));
      payments.add(from + ">" + to + ":" + amount);
      left.merge(from, amount, Integer::sum);
      left.merge(to, -amount, Integer::sum);
    }
  }

  boolean undo() {
    if (expenses.isEmpty()) return false;
    expenses.remove(expenses.size() - 1);
    return true;
  }

  int spent(String person) {
    int total = 0;
    for (Expense e : expenses) {
      int position = e.shared.indexOf(person);
      if (position >= 0) total += e.shareOf(position);
    }
    return total;
  }
}
