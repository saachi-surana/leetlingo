import java.util.*;

class Ledger {
  private static class Account {
    final String id;
    int balance;
    int moves;
    final Map<String, Integer> spent = new HashMap<>();

    Account(String id) {
      this.id = id;
    }
  }

  private final Map<String, Account> accounts = new HashMap<>();

  boolean open(String id) {
    return accounts.putIfAbsent(id, new Account(id)) == null;
  }

  Integer credit(String id, int amount) {
    Account a = accounts.get(id);
    if (a == null) return null;
    a.balance += amount;
    a.moves++;
    return a.balance;
  }

  Integer debit(String id, int amount, String category) {
    Account a = accounts.get(id);
    if (a == null || a.balance < amount) return null;
    return spend(a, amount, category);
  }

  private int spend(Account a, int amount, String category) {
    a.balance -= amount;
    a.moves++;
    a.spent.merge(category, amount, Integer::sum);
    return a.balance;
  }

  Integer balance(String id) {
    Account a = accounts.get(id);
    return a == null ? null : a.balance;
  }

  List<String> topCategories(String id, int n) {
    Account a = accounts.get(id);
    if (a == null) return List.of();
    Map<String, Integer> spent = a.spent;
    return spent.entrySet().stream()
        .sorted(Map.Entry.<String, Integer>comparingByValue(Comparator.reverseOrder()).thenComparing(Map.Entry.comparingByKey()))
        .limit(n)
        .map(e -> e.getKey() + ":" + e.getValue())
        .toList();
  }

  List<String> mostActive(int n) {
    return accounts.values().stream()
        .sorted(Comparator.comparingInt((Account a) -> -moves(a)).thenComparing(a -> a.id))
        .limit(n)
        .map(a -> a.id)
        .toList();
  }

  private static int moves(Account a) {
    return a.moves;
  }
}
