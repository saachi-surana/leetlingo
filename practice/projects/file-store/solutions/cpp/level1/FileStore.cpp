#include <map>
#include <optional>
#include <string>
#include <utility>

class FileStore {
 public:
  std::optional<int> put(const std::string& path, int size) {
    const auto [it, added] = files_.try_emplace(path, size);
    if (added) return std::nullopt;
    return std::exchange(it->second, size); // sets the new size, returns the old one
  }

  std::optional<int> size(const std::string& path) const {
    const auto it = files_.find(path);
    if (it == files_.end()) return std::nullopt;
    return it->second;
  }

  bool move(const std::string& from, const std::string& to) {
    const auto it = files_.find(from);
    if (it == files_.end() || files_.contains(to)) return false;
    files_[to] = it->second; // adding to a std::map keeps other iterators valid
    files_.erase(it);
    return true;
  }

  // "delete" is a keyword in C++, so this method ends with an underscore.
  std::optional<int> delete_(const std::string& path) {
    const std::optional<int> old = size(path);
    files_.erase(path);
    return old;
  }

 private:
  std::map<std::string, int> files_; // sorted by path
};
