import java.util.*;

class MessageQueue {
  private static class Topic {
    final List<String> messages = new ArrayList<>();
    final Map<String, Integer> next = new HashMap<>(); // consumer -> next offset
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
    int at = t.next.getOrDefault(consumer, 0);
    if (at == t.messages.size()) {
      t.next.put(consumer, at);
      return null;
    }
    t.next.put(consumer, at + 1);
    return t.messages.get(at);
  }

  String peek(String topic, String consumer) {
    Topic t = topics.get(topic);
    if (t == null) return null;
    int at = t.next.getOrDefault(consumer, 0);
    return at < t.messages.size() ? t.messages.get(at) : null;
  }

  Integer lag(String topic, String consumer) {
    Topic t = topics.get(topic);
    return t == null ? null : t.messages.size() - t.next.getOrDefault(consumer, 0);
  }

  List<String> slowest(String topic, int n) {
    Topic t = topics.get(topic);
    if (t == null) return List.of();
    return t.next.keySet().stream()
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
    t.next.put(consumer, Math.min(offset, t.messages.size()));
    return true;
  }
}
