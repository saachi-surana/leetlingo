import java.util.*;

class MessageQueue {
  private static class Topic {
    final TreeMap<Integer, String> messages = new TreeMap<>(); // by offset
    int end; // offset of the next message
    int maxDeliveries = Integer.MAX_VALUE;
    final Map<String, Reader> readers = new HashMap<>();

    Reader reader(String consumer) {
      return readers.computeIfAbsent(consumer, k -> new Reader());
    }

    int first() {
      return messages.isEmpty() ? end : messages.firstKey();
    }
  }

  /** One consumer's place in one topic. */
  private static class Reader {
    int next;
    final TreeMap<Integer, Delivery> pending = new TreeMap<>(); // by offset
    final Set<Integer> dead = new LinkedHashSet<>();
  }

  private static class Delivery {
    int visibleAt;
    int count;
  }

  private final Map<String, Topic> topics = new HashMap<>();

  boolean createTopic(String topic) {
    return topics.putIfAbsent(topic, new Topic()) == null;
  }

  Integer publish(String topic, String message) {
    Topic t = topics.get(topic);
    if (t == null) return null;
    t.messages.put(t.end, message);
    return t.end++;
  }

  String poll(String topic, String consumer) {
    Topic t = topics.get(topic);
    if (t == null) return null;
    Integer offset = advance(t, t.reader(consumer));
    return offset == null ? null : t.messages.get(offset);
  }

  String peek(String topic, String consumer) {
    Topic t = topics.get(topic);
    if (t == null) return null;
    int at = t.readers.containsKey(consumer) ? t.reader(consumer).next : 0;
    return t.messages.get(Math.max(at, t.first()));
  }

  /** Move past the next unread message and return its offset, or null. */
  private static Integer advance(Topic t, Reader r) {
    r.next = Math.max(r.next, t.first());
    return r.next < t.end ? r.next++ : null;
  }

  Integer lag(String topic, String consumer) {
    Topic t = topics.get(topic);
    return t == null ? null : lag(t, t.readers.getOrDefault(consumer, new Reader()));
  }

  private static int lag(Topic t, Reader r) {
    return t.end - Math.max(r.next, t.first()) + r.pending.size();
  }

  List<String> slowest(String topic, int n) {
    Topic t = topics.get(topic);
    if (t == null) return List.of();
    return t.readers.keySet().stream()
        .sorted(Comparator.comparingInt((String c) -> -lag(topic, c)).thenComparing(Comparator.naturalOrder()))
        .limit(n)
        .map(c -> c + ":" + lag(topic, c))
        .toList();
  }

  List<Integer> search(String topic, String text) {
    Topic t = topics.get(topic);
    List<Integer> found = new ArrayList<>();
    if (t == null) return found;
    t.messages.forEach((offset, m) -> {
      if (m.contains(text)) found.add(offset);
    });
    return found;
  }

  boolean seek(String topic, String consumer, int offset) {
    Topic t = topics.get(topic);
    if (t == null || offset < 0) return false;
    Reader r = new Reader();
    r.next = Math.min(offset, t.end);
    t.readers.put(consumer, r);
    return true;
  }

  String receive(int time, String topic, String consumer, int hide) {
    Topic t = topics.get(topic);
    if (t == null) return null;
    Reader r = t.reader(consumer);
    Integer offset = redeliver(t, r, time);
    if (offset == null) offset = advance(t, r);
    if (offset == null) return null;
    Delivery d = r.pending.computeIfAbsent(offset, k -> new Delivery());
    d.visibleAt = time + hide;
    d.count++;
    return offset + ":" + t.messages.get(offset);
  }

  boolean ack(String topic, String consumer, int offset) {
    Topic t = topics.get(topic);
    return t != null && t.readers.containsKey(consumer) && t.reader(consumer).pending.remove(offset) != null;
  }

  List<Integer> pending(String topic, String consumer) {
    Topic t = topics.get(topic);
    if (t == null || !t.readers.containsKey(consumer)) return List.of();
    return List.copyOf(t.reader(consumer).pending.keySet());
  }

  /** The lowest offset due again. Sets aside any that ran out of deliveries. */
  private static Integer redeliver(Topic t, Reader r, int time) {
    for (int offset : List.copyOf(r.pending.keySet())) {
      Delivery d = r.pending.get(offset);
      if (d.visibleAt > time) continue;
      if (d.count < t.maxDeliveries) return offset;
      r.pending.remove(offset);
      r.dead.add(offset);
    }
    return null;
  }

  boolean setMaxDeliveries(String topic, int times) {
    Topic t = topics.get(topic);
    if (t != null) t.maxDeliveries = times;
    return t != null;
  }

  List<String> deadLetters(String topic, String consumer) {
    Topic t = topics.get(topic);
    if (t == null || !t.readers.containsKey(consumer)) return List.of();
    return t.reader(consumer).dead.stream().map(o -> o + ":" + t.messages.get(o)).toList();
  }

  int revive(String topic, String consumer) {
    Topic t = topics.get(topic);
    if (t == null || !t.readers.containsKey(consumer)) return 0;
    Reader r = t.reader(consumer);
    int count = r.dead.size();
    for (int offset : r.dead) r.pending.put(offset, new Delivery());
    r.dead.clear();
    return count;
  }

  Integer trim(String topic, int offset) {
    Topic t = topics.get(topic);
    if (t == null) return null;
    var old = t.messages.headMap(offset);
    int count = old.size();
    old.clear();
    for (Reader r : t.readers.values()) {
      r.pending.headMap(offset).clear();
      r.dead.removeIf(o -> o < offset);
    }
    return count;
  }
}
