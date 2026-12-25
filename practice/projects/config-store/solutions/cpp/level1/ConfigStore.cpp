#include <charconv>
#include <map>
#include <optional>
#include <string>
#include <system_error>

class ConfigStore {
 public:
  std::optional<std::string> put(const std::string& key, const std::string& value) {
    const std::optional<std::string> old = get(key);
    values_[key] = value;
    return old;
  }

  std::optional<std::string> get(const std::string& key) const {
    const auto it = values_.find(key);
    if (it == values_.end()) return std::nullopt;
    return it->second;
  }

  bool remove(const std::string& key) {
    return values_.erase(key) > 0; // erase returns how many it removed
  }

  std::optional<int> increment(const std::string& key, int by) {
    const std::optional<int> old = parse(get(key).value_or("0"));
    if (!old) return std::nullopt;
    values_[key] = std::to_string(*old + by);
    return *old + by;
  }

 private:
  std::map<std::string, std::string> values_;

  /** The whole text as a number. std::stoi would accept "12abc" and throw for "abc". */
  static std::optional<int> parse(const std::string& text) {
    int number = 0;
    const char* end = text.data() + text.size();
    const auto [stop, error] = std::from_chars(text.data(), end, number);
    if (error != std::errc() || stop != end) return std::nullopt;
    return number;
  }
};
