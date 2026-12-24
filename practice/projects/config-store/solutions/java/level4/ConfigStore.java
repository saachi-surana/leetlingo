import java.util.*;

class ConfigStore {
  private static final int NEVER = Integer.MAX_VALUE;

  private static class Entry {
    String value;
    int reads;
    int expires = NEVER;

    Entry copy() {
      Entry e = new Entry();
      e.value = value;
      e.reads = reads;
      e.expires = expires;
      return e;
    }
  }

  private int now;
  private TreeMap<String, Entry> entries = new TreeMap<>();
  private final Deque<TreeMap<String, Entry>> saved = new ArrayDeque<>(); // innermost first

  /** The live entry for a key, or null. */
  private Entry find(String key) {
    Entry e = entries.get(key);
    if (e != null && e.expires <= now) {
      entries.remove(key);
      return null;
    }
    return e;
  }

  /** Set a value, keeping the reads of an existing key. */
  private Entry set(String key, String value) {
    Entry e = find(key);
    if (e == null) entries.put(key, e = new Entry());
    e.value = value;
    return e;
  }

  String put(String key, String value) {
    String old = peek(key);
    set(key, value).expires = NEVER;
    return old;
  }

  private String peek(String key) {
    Entry e = find(key);
    return e == null ? null : e.value;
  }

  String get(String key) {
    Entry e = find(key);
    if (e == null) return null;
    e.reads++;
    return e.value;
  }

  boolean remove(String key) {
    return find(key) != null && entries.remove(key) != null;
  }

  Integer increment(String key, int by) {
    String old = find(key) == null ? "0" : peek(key);
    int next;
    try {
      next = Integer.parseInt(old) + by;
    } catch (NumberFormatException e) {
      return null;
    }
    set(key, String.valueOf(next));
    return next;
  }

  List<String> keys(String group) {
    entries.values().removeIf(e -> e.expires <= now);
    return entries.keySet().stream().filter(k -> inGroup(k, group)).toList();
  }

  List<String> mostRead(String group, int n) {
    return keys(group).stream()
        .filter(k -> entries.get(k).reads > 0)
        .sorted(Comparator.comparingInt((String k) -> -entries.get(k).reads).thenComparing(Comparator.naturalOrder()))
        .limit(n)
        .map(k -> k + "=" + entries.get(k).reads)
        .toList();
  }

  int removeGroup(String group) {
    List<String> doomed = keys(group);
    doomed.forEach(entries::remove);
    return doomed.size();
  }

  private static boolean inGroup(String key, String group) {
    return group.isEmpty() || key.equals(group) || key.startsWith(group + ".");
  }

  String putFor(int time, String key, String value, int ttl) {
    now = time;
    String old = peek(key);
    set(key, value).expires = time + ttl;
    return old;
  }

  String getAt(int time, String key) {
    now = time;
    return get(key);
  }

  Integer timeLeft(int time, String key) {
    now = time;
    Entry e = find(key);
    if (e == null) return null;
    return e.expires == NEVER ? -1 : e.expires - time;
  }

  int begin() {
    keys(""); // drop expired keys, so they are not saved
    TreeMap<String, Entry> copy = new TreeMap<>();
    entries.forEach((k, e) -> copy.put(k, e.copy()));
    saved.push(copy);
    return saved.size();
  }

  boolean commit() {
    return saved.poll() != null;
  }

  boolean rollback() {
    if (saved.isEmpty()) return false;
    entries = saved.pop();
    return true;
  }

  List<String> changed() {
    if (saved.isEmpty()) return List.of();
    Map<String, Entry> before = saved.peek();
    TreeSet<String> all = new TreeSet<>(keys(""));
    all.addAll(before.keySet());
    return all.stream()
        .filter(k -> !Objects.equals(peek(k), before.containsKey(k) ? before.get(k).value : null))
        .toList();
  }
}
