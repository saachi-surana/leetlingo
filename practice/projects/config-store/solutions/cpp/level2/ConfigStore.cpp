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
    entries_[key].value = value; // keeps the reads of an existing key
    return old;
  }

  std::optional<std::string> get(const std::string& key) {
    Entry* e = find(key);
    if (!e) return std::nullopt;
    e->reads++;
    return e->value;
  }

  bool remove(const std::string& key) {
    return entries_.erase(key) > 0; // erase returns how many it removed
  }

  std::optional<int> increment(const std::string& key, int by) {
    const std::optional<int> old = parse(peek(key).value_or("0"));
    if (!old) return std::nullopt;
    entries_[key].value = std::to_string(*old + by);
    return *old + by;
  }

  std::vector<std::string> keys(const std::string& group) const {
    std::vector<std::string> out;
    for (const auto& [key, entry] : entries_) {
      if (inGroup(key, group)) out.push_back(key);
    }
    return out;
  }

  std::vector<std::string> mostRead(const std::string& group, int n) const {
    std::vector<std::pair<std::string, int>> rows;
    for (const std::string& key : keys(group)) {
      const int reads = entries_.at(key).reads; // [] is not allowed in a const method, at() is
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

 private:
  struct Entry {
    std::string value;
    int reads = 0;
  };

  std::map<std::string, Entry> entries_;

  /** A pointer because a reference cannot be "none". The map still owns the entry. */
  Entry* find(const std::string& key) {
    const auto it = entries_.find(key);
    return it == entries_.end() ? nullptr : &it->second;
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
