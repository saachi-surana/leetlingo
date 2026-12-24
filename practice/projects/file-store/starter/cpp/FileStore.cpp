#include <optional>
#include <string>

class FileStore {
 public:
  std::optional<int> put(const std::string& path, int size) {
    // TODO
    return std::nullopt;
  }

  std::optional<int> size(const std::string& path) {
    // TODO
    return std::nullopt;
  }

  bool move(const std::string& from, const std::string& to) {
    // TODO
    return false;
  }

  // "delete" is a keyword in C++, so this method ends with an underscore.
  std::optional<int> delete_(const std::string& path) {
    // TODO
    return std::nullopt;
  }
};
