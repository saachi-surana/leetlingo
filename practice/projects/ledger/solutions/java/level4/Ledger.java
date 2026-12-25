import java.util.*;

class Ledger {
  private static class Account {
    final String id;
    int balance;
    final List<Entry> entries = new ArrayList<>();
    final TreeMap<Integer, Integer> history = new TreeMap<>();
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

  /** One credit (category is null) or debit. */
  private static class Entry {
    final Account account;
    final int amount;
    final String category;
    boolean reversed;

    Entry(Account account, int amount, String category) {
      this.account = account;
      this.amount = amount;
      this.category = category;
    }
  }

  private final Map<String, Account> accounts = new HashMap<>();
  private final Map<String, Hold> holds = new HashMap<>();
  private int now;
  private final List<Entry> entries = new ArrayList<>();

  boolean open(String id) {
    return accounts.putIfAbsent(id, new Account(id)) == null;
  }

  Integer credit(String id, int amount) {
    return creditAt(now, id, amount) == null ? null : balance(id);
  }

  Integer debit(String id, int amount, String category) {
    return debitAt(now, id, amount, category) == null ? null : balance(id);
  }

  Integer balance(String id) {
    Account a = accounts.get(id);
    return a == null ? null : a.balance;
  }

  List<String> topCategories(String id, int n) {
    Account a = accounts.get(id);
    if (a == null) return List.of();
    Map<String, Integer> spent = new HashMap<>();
    for (Entry e : a.entries) if (!e.reversed && e.category != null) spent.merge(e.category, e.amount, Integer::sum);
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
    return (int) a.entries.stream().filter(e -> !e.reversed).count();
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
    record(time, new Entry(h.account, h.amount, category));
    return h.account.balance;
  }

  Integer available(int time, String id) {
    now = time;
    Account a = accounts.get(id);
    return a == null ? null : a.available(time);
  }

  String creditAt(int time, String id, int amount) {
    now = time;
    Account a = accounts.get(id);
    return a == null ? null : record(time, new Entry(a, amount, null));
  }

  String debitAt(int time, String id, int amount, String category) {
    now = time;
    Account a = accounts.get(id);
    if (a == null || a.available(time) < amount) return null;
    return record(time, new Entry(a, amount, category));
  }

  boolean reverse(int time, String entryId) {
    now = time;
    int index;
    try {
      index = Integer.parseInt(entryId.substring(1)) - 1;
    } catch (RuntimeException e) {
      return false;
    }
    if (index < 0 || index >= entries.size()) return false;
    Entry e = entries.get(index);
    boolean credit = e.category == null;
    if (e.reversed || (credit && e.account.available(time) < e.amount)) return false;
    e.reversed = true;
    move(time, e.account, credit ? -e.amount : e.amount);
    return true;
  }

  Integer balanceAt(String id, int time) {
    Account a = accounts.get(id);
    if (a == null) return null;
    Map.Entry<Integer, Integer> last = a.history.floorEntry(time);
    return last == null ? 0 : last.getValue();
  }

  private String record(int time, Entry e) {
    entries.add(e);
    e.account.entries.add(e);
    move(time, e.account, e.category == null ? e.amount : -e.amount);
    return "e" + entries.size();
  }

  private static void move(int time, Account a, int delta) {
    a.balance += delta;
    a.history.put(time, a.balance);
  }
}
