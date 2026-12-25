#include <algorithm>
#include <cstddef>
#include <limits>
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
    t->messages[t->end] = message;
    return t->end++;
  }

  std::optional<std::string> poll(const std::string& topic, const std::string& consumer) {
    Topic* t = find(topic);
    if (!t) return std::nullopt;
    const std::optional<int> offset = advance(*t, t->readers[consumer]); // [] adds a missing reader
    if (!offset) return std::nullopt;
    return t->messages.at(*offset);
  }

  std::optional<std::string> peek(const std::string& topic, const std::string& consumer) {
    const Topic* t = find(topic);
    if (!t) return std::nullopt;
    const auto reader = t->readers.find(consumer); // unlike [], find adds nothing
    const int at = reader == t->readers.end() ? 0 : reader->second.next;
    const auto message = t->messages.lower_bound(at); // the first one at or after "at"
    if (message == t->messages.end()) return std::nullopt;
    return message->second;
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
    for (const auto& [offset, message] : t->messages) {
      if (message.find(text) != std::string::npos) found.push_back(offset);
    }
    return found;
  }

  bool seek(const std::string& topic, const std::string& consumer, int offset) {
    Topic* t = find(topic);
    if (!t || offset < 0) return false;
    t->readers[consumer] = Reader{std::min(offset, t->end)};
    return true;
  }

  std::optional<std::string> receive(int time, const std::string& topic, const std::string& consumer, int hide) {
    Topic* t = find(topic);
    if (!t) return std::nullopt;
    Reader& r = t->readers[consumer]; // a reference: changing r changes the map
    std::optional<int> offset = redeliver(*t, r, time);
    if (!offset) offset = advance(*t, r);
    if (!offset) return std::nullopt;
    Delivery& d = r.pending[*offset];
    d.visibleAt = time + hide;
    d.count++;
    return std::to_string(*offset) + ":" + t->messages.at(*offset);
  }

  bool ack(const std::string& topic, const std::string& consumer, int offset) {
    Reader* r = findReader(topic, consumer);
    return r && r->pending.erase(offset) > 0; // erase returns how many it removed
  }

  std::vector<int> pending(const std::string& topic, const std::string& consumer) {
    std::vector<int> out;
    if (const Reader* r = findReader(topic, consumer)) {
      for (const auto& [offset, delivery] : r->pending) out.push_back(offset);
    }
    return out;
  }

  bool setMaxDeliveries(const std::string& topic, int times) {
    Topic* t = find(topic);
    if (t) t->maxDeliveries = times;
    return t != nullptr;
  }

  std::vector<std::string> deadLetters(const std::string& topic, const std::string& consumer) {
    std::vector<std::string> out;
    if (const Reader* r = findReader(topic, consumer)) {
      const Topic* t = find(topic);
      for (const int offset : r->dead) out.push_back(std::to_string(offset) + ":" + t->messages.at(offset));
    }
    return out;
  }

  int revive(const std::string& topic, const std::string& consumer) {
    Reader* r = findReader(topic, consumer);
    if (!r) return 0;
    for (const int offset : r->dead) r->pending[offset] = Delivery{};
    const int count = static_cast<int>(r->dead.size());
    r->dead.clear();
    return count;
  }

  std::optional<int> trim(const std::string& topic, int offset) {
    Topic* t = find(topic);
    if (!t) return std::nullopt;
    const std::size_t before = t->messages.size();
    t->messages.erase(t->messages.begin(), t->messages.lower_bound(offset));
    for (auto& [name, r] : t->readers) { // auto&, not auto: a copy would lose the changes
      r.pending.erase(r.pending.begin(), r.pending.lower_bound(offset));
      std::erase_if(r.dead, [&](int o) { return o < offset; });
    }
    return static_cast<int>(before - t->messages.size());
  }

 private:
  struct Delivery {
    int visibleAt = 0;
    int count = 0;
  };

  /** One consumer's place in one topic. */
  struct Reader {
    int next = 0;
    std::map<int, Delivery> pending = {}; // by offset
    std::vector<int> dead = {};
  };

  struct Topic {
    std::map<int, std::string> messages; // by offset
    int end = 0; // offset of the next message
    int maxDeliveries = std::numeric_limits<int>::max();
    std::map<std::string, Reader> readers;

    int first() const { return messages.empty() ? end : messages.begin()->first; }
  };

  std::map<std::string, Topic> topics_;

  /** A pointer because a reference cannot be "none". The map still owns the topic. */
  Topic* find(const std::string& topic) {
    const auto it = topics_.find(topic);
    return it == topics_.end() ? nullptr : &it->second;
  }

  Reader* findReader(const std::string& topic, const std::string& consumer) {
    Topic* t = find(topic);
    if (!t) return nullptr;
    const auto it = t->readers.find(consumer);
    return it == t->readers.end() ? nullptr : &it->second;
  }

  /** The lowest offset due again. Sets aside any that ran out of deliveries. */
  static std::optional<int> redeliver(const Topic& t, Reader& r, int time) {
    for (auto it = r.pending.begin(); it != r.pending.end();) {
      const auto& [offset, d] = *it;
      if (d.visibleAt > time) {
        ++it;
        continue;
      }
      if (d.count < t.maxDeliveries) return offset;
      r.dead.push_back(offset);
      it = r.pending.erase(it); // "it" is no longer valid, so continue from the result
    }
    return std::nullopt;
  }

  /** Move past the next unread message and return its offset, if there is one. */
  static std::optional<int> advance(const Topic& t, Reader& r) {
    r.next = std::max(r.next, t.first());
    if (r.next >= t.end) return std::nullopt;
    return r.next++;
  }

  static int lag(const Topic& t, const Reader& r) { return t.end - std::max(r.next, t.first()) + static_cast<int>(r.pending.size()); }
};
