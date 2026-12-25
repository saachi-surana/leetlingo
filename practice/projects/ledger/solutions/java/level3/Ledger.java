import java.util.*;

class Ledger {
  private static class Account {
    final String id;
    int balance;
    int moves;
    final Map<String, Integer> spent = new HashMap<>();
    final List<Hold> holds = new ArrayList<>();

    Account(String id) {
      this.id = id;
    }

    int available(int time) {
      int held = 0;
      for (Hold h : holds) if (h.liveAt(time)) held += h.amount;
      return balance - held;
    }
  }

  private static class Hold {
    final Account account;
    final int amount;
    final int expires;
    boolean captured;

    Hold(Account account, int amount, int expires) {
      this.account = account;
      this.amount = amount;
      this.expires = expires;
    }

    boolean liveAt(int time) {
      return !captured && time < expires;
    }
  }

  private final Map<String, Account> accounts = new HashMap<>();
  private final Map<String, Hold> holds = new HashMap<>();
  private int now;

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
    if (a == null || a.available(now) < amount) return null;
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

  String placeHold(int time, String id, int amount, int ttl) {
    now = time;
    Account a = accounts.get(id);
    if (a == null || a.available(time) < amount) return null;
    Hold h = new Hold(a, amount, time + ttl);
    a.holds.add(h);
    String holdId = "h" + (holds.size() + 1);
    holds.put(holdId, h);
    return holdId;
  }

  Integer capture(int time, String holdId, String category) {
    now = time;
    Hold h = holds.get(holdId);
    if (h == null || !h.liveAt(time)) return null;
    h.captured = true;
    return spend(h.account, h.amount, category);
  }

  Integer available(int time, String id) {
    now = time;
    Account a = accounts.get(id);
    return a == null ? null : a.available(time);
  }
}
