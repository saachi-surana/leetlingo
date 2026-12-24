#include <map>
#include <optional>
#include <string>
#include <vector>

class MessageQueue {
 public:
  bool createTopic(const std::string& topic) {
    return topics_.try_emplace(topic).second; // false if the key was there already
  }

  std::optional<int> publish(const std::string& topic, const std::string& message) {
    Topic* t = find(topic);
    if (!t) return std::nullopt;
    t->messages.push_back(message);
    return t->end() - 1;
  }

  std::optional<std::string> poll(const std::string& topic, const std::string& consumer) {
    Topic* t = find(topic);
    if (!t) return std::nullopt;
    const std::optional<int> offset = advance(*t, t->readers[consumer]); // [] adds a missing reader
    if (!offset) return std::nullopt;
    return t->messages[*offset];
  }

  std::optional<std::string> peek(const std::string& topic, const std::string& consumer) {
    const Topic* t = find(topic);
    if (!t) return std::nullopt;
    const auto reader = t->readers.find(consumer); // unlike [], find adds nothing
    const int at = reader == t->readers.end() ? 0 : reader->second.next;
    if (at >= t->end()) return std::nullopt;
    return t->messages[at];
  }

 private:
  /** One consumer's place in one topic. */
  struct Reader {
    int next = 0;
  };

  struct Topic {
    std::vector<std::string> messages;
    std::map<std::string, Reader> readers;

    /** The offset of the next message. size() is unsigned, so it is made an int once, here. */
    int end() const { return static_cast<int>(messages.size()); }
  };

  std::map<std::string, Topic> topics_;

  /** A pointer because a reference cannot be "none". The map still owns the topic. */
  Topic* find(const std::string& topic) {
    const auto it = topics_.find(topic);
    return it == topics_.end() ? nullptr : &it->second;
  }

  /** Move past the next unread message and return its offset, if there is one. */
  static std::optional<int> advance(const Topic& t, Reader& r) {
    if (r.next >= t.end()) return std::nullopt;
    return r.next++;
  }
};
