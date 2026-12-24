#include <algorithm>
#include <charconv>
#include <map>
#include <optional>
#include <string>
#include <system_error>
#include <utility>
#include <vector>

class ConfigStore {
 public:
  std::optional<std::string> put(const std::string& key, const std::string& value) {
    const std::optional<std::string> old = peek(key);
    Entry& e = entries_[key]; // keeps the reads of an existing key
    e.value = value;
    e.expires.reset();
    return old;
  }

  std::optional<std::string> get(const std::string& key) {
    Entry* e = find(key);
    if (!e) return std::nullopt;
    e->reads++;
    return e->value;
  }

  bool remove(const std::string& key) {
    return find(key) && entries_.erase(key) > 0;
  }

  std::optional<int> increment(const std::string& key, int by) {
    const std::optional<int> old = parse(peek(key).value_or("0"));
    if (!old) return std::nullopt;
    entries_[key].value = std::to_string(*old + by);
    return *old + by;
  }

  std::vector<std::string> keys(const std::string& group) {
    std::erase_if(entries_, [&](const auto& item) { return expired(item.second); });
    std::vector<std::string> out;
    for (const auto& [key, entry] : entries_) {
      if (inGroup(key, group)) out.push_back(key);
    }
    return out;
  }

  std::vector<std::string> mostRead(const std::string& group, int n) {
    std::vector<std::pair<std::string, int>> rows;
    for (const std::string& key : keys(group)) {
      const int reads = entries_[key].reads;
      if (reads > 0) rows.emplace_back(key, reads);
    }
    // The keys are in order, and a stable sort keeps that order among equals.
    std::stable_sort(rows.begin(), rows.end(), [](const auto& a, const auto& b) { return a.second > b.second; });
    std::vector<std::string> out;
    for (const auto& [key, reads] : rows) {
      if (static_cast<int>(out.size()) == n) break;
      out.push_back(key + "=" + std::to_string(reads));
    }
    return out;
  }

  int removeGroup(const std::string& group) {
    const std::vector<std::string> doomed = keys(group);
    for (const std::string& key : doomed) entries_.erase(key);
    return static_cast<int>(doomed.size());
  }

  std::optional<std::string> putFor(int time, const std::string& key, const std::string& value, int ttl) {
    now_ = time;
    const std::optional<std::string> old = put(key, value);
    entries_[key].expires = time + ttl;
    return old;
  }

  std::optional<std::string> getAt(int time, const std::string& key) {
    now_ = time;
    return get(key);
  }

  std::optional<int> timeLeft(int time, const std::string& key) {
    now_ = time;
    const Entry* e = find(key);
    if (!e) return std::nullopt;
    return e->expires ? *e->expires - time : -1;
  }

 private:
  struct Entry {
    std::string value;
    int reads = 0;
    std::optional<int> expires = {}; // empty: never
  };

  std::map<std::string, Entry> entries_;
  int now_ = 0;

  bool expired(const Entry& e) const { return e.expires && *e.expires <= now_; }

  /** The live entry for a key, or null. Forgets it if it has expired. */
  Entry* find(const std::string& key) {
    const auto it = entries_.find(key);
    if (it == entries_.end()) return nullptr;
    if (!expired(it->second)) return &it->second;
    entries_.erase(it);
    return nullptr;
  }

  /** The value, without counting a read. */
  std::optional<std::string> peek(const std::string& key) {
    const Entry* e = find(key);
    if (!e) return std::nullopt;
    return e->value;
  }

  static bool inGroup(const std::string& key, const std::string& group) {
    return group.empty() || key == group || key.starts_with(group + ".");
  }

  /** The whole text as a number. std::stoi would accept "12abc" and throw for "abc". */
  static std::optional<int> parse(const std::string& text) {
    int number = 0;
    const char* end = text.data() + text.size();
    const auto [stop, error] = std::from_chars(text.data(), end, number);
    if (error != std::errc() || stop != end) return std::nullopt;
    return number;
  }
};
