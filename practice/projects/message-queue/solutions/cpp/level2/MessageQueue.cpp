#include <algorithm>
#include <map>
#include <optional>
#include <string>
#include <utility>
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

  std::optional<int> lag(const std::string& topic, const std::string& consumer) {
    const Topic* t = find(topic);
    if (!t) return std::nullopt;
    const auto reader = t->readers.find(consumer);
    return lag(*t, reader == t->readers.end() ? Reader{} : reader->second);
  }

  std::vector<std::string> slowest(const std::string& topic, int n) {
    const Topic* t = find(topic);
    if (!t) return {};
    std::vector<std::pair<std::string, int>> rows;
    for (const auto& [consumer, reader] : t->readers) rows.emplace_back(consumer, lag(*t, reader));
    // The map is in name order, and a stable sort keeps that order among equals.
    std::stable_sort(rows.begin(), rows.end(), [](const auto& a, const auto& b) { return a.second > b.second; });
    std::vector<std::string> out;
    for (const auto& [consumer, count] : rows) {
      if (static_cast<int>(out.size()) == n) break;
      out.push_back(consumer + ":" + std::to_string(count));
    }
    return out;
  }

  std::vector<int> search(const std::string& topic, const std::string& text) {
    const Topic* t = find(topic);
    std::vector<int> found;
    if (!t) return found;
    for (int i = 0; i < t->end(); i++) {
      if (t->messages[i].find(text) != std::string::npos) found.push_back(i);
    }
    return found;
  }

  bool seek(const std::string& topic, const std::string& consumer, int offset) {
    Topic* t = find(topic);
    if (!t || offset < 0) return false;
    t->readers[consumer] = Reader{std::min(offset, t->end())};
    return true;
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

  static int lag(const Topic& t, const Reader& r) { return t.end() - r.next; }
};
