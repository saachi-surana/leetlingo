import java.util.*;

class MessageQueue {
  private static class Topic {
    final List<String> messages = new ArrayList<>();
    final Map<String, Reader> readers = new HashMap<>();

    Reader reader(String consumer) {
      return readers.computeIfAbsent(consumer, k -> new Reader());
    }
  }

  /** One consumer's place in one topic. */
  private static class Reader {
    int next;
    final TreeMap<Integer, Integer> pending = new TreeMap<>(); // offset -> visible again at
  }

  private final Map<String, Topic> topics = new HashMap<>();

  boolean createTopic(String topic) {
    return topics.putIfAbsent(topic, new Topic()) == null;
  }

  Integer publish(String topic, String message) {
    Topic t = topics.get(topic);
    if (t == null) return null;
    t.messages.add(message);
    return t.messages.size() - 1;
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
    return at < t.messages.size() ? t.messages.get(at) : null;
  }

  /** Move past the next unread message and return its offset, or null. */
  private static Integer advance(Topic t, Reader r) {
    return r.next < t.messages.size() ? r.next++ : null;
  }

  Integer lag(String topic, String consumer) {
    Topic t = topics.get(topic);
    return t == null ? null : lag(t, t.readers.getOrDefault(consumer, new Reader()));
  }

  private static int lag(Topic t, Reader r) {
    return t.messages.size() - r.next + r.pending.size();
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
    for (int i = 0; i < t.messages.size(); i++) if (t.messages.get(i).contains(text)) found.add(i);
    return found;
  }

  boolean seek(String topic, String consumer, int offset) {
    Topic t = topics.get(topic);
    if (t == null || offset < 0) return false;
    Reader r = new Reader();
    r.next = Math.min(offset, t.messages.size());
    t.readers.put(consumer, r);
    return true;
  }

  String receive(int time, String topic, String consumer, int hide) {
    Topic t = topics.get(topic);
    if (t == null) return null;
    Reader r = t.reader(consumer);
    Integer offset = null;
    for (var p : r.pending.entrySet()) {
      if (p.getValue() <= time) {
        offset = p.getKey();
        break;
      }
    }
    if (offset == null) offset = advance(t, r);
    if (offset == null) return null;
    r.pending.put(offset, time + hide);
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
}
