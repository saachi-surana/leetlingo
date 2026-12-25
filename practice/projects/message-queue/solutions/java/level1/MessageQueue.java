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
}
