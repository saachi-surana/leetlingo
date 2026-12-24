#include <optional>
#include <string>

class ConfigStore {
 public:
  std::optional<std::string> put(const std::string& key, const std::string& value) {
    // TODO
    return std::nullopt;
  }

  std::optional<std::string> get(const std::string& key) {
    // TODO
    return std::nullopt;
  }

  bool remove(const std::string& key) {
    // TODO
    return false;
  }

  std::optional<int> increment(const std::string& key, int by) {
    // TODO
    return std::nullopt;
  }
};
