#include <algorithm>
#include <cstddef>
#include <map>
#include <optional>
#include <set>
#include <string>
#include <utility>
#include <vector>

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
    return deleteAt(now_, path);
  }

  int usage(const std::string& folder) const {
    int total = 0;
    for (const auto& [path, size] : inside(folder)) total += size;
    return total;
  }

  std::vector<std::string> largest(const std::string& folder, int n) const {
    auto files = inside(folder);
    // They are in path order, and a stable sort keeps that order among equals.
    std::stable_sort(files.begin(), files.end(), [](const auto& a, const auto& b) { return a.second > b.second; });
    std::vector<std::string> out;
    for (const auto& [path, size] : files) {
      if (static_cast<int>(out.size()) == n) break;
      out.push_back(path + "(" + std::to_string(size) + ")");
    }
    return out;
  }

  std::vector<std::string> children(const std::string& folder) const {
    const std::size_t start = prefix(folder).size();
    std::set<std::string> names; // sorted, no duplicates
    for (const auto& [path, size] : inside(folder)) {
      const std::size_t slash = path.find('/', start);
      // The second argument of substr is a length, not an end as in Java.
      names.insert(slash == std::string::npos ? path.substr(start) : path.substr(start, slash + 1 - start));
    }
    return {names.begin(), names.end()};
  }

  std::optional<int> deleteAt(int time, const std::string& path) {
    now_ = time;
    const std::optional<int> old = size(path);
    if (old) trash_[path].push_back({*old, time});
    files_.erase(path);
    return old;
  }

  bool restore(int time, const std::string& path) {
    now_ = time;
    const auto it = trash_.find(path);
    if (files_.contains(path) || it == trash_.end()) return false;
    std::vector<Trashed>& versions = it->second;
    if (versions.empty() || !versions.back().restorableAt(time)) return false;
    files_[path] = versions.back().size;
    versions.pop_back(); // returns nothing, so read back() first
    return true;
  }

  int trashSize(int time) {
    now_ = time;
    int total = 0;
    for (const auto& [path, versions] : trash_) {
      for (const Trashed& t : versions) {
        if (t.restorableAt(time)) total += t.size;
      }
    }
    return total;
  }

 private:
  static constexpr int KEEP_SECONDS = 100;

  struct Trashed {
    int size;
    int deletedAt;

    bool restorableAt(int time) const { return time < deletedAt + KEEP_SECONDS; }
  };

  std::map<std::string, int> files_; // sorted by path
  std::map<std::string, std::vector<Trashed>> trash_; // newest last
  int now_ = 0;

  static std::string prefix(const std::string& folder) { return folder == "/" ? "/" : folder + "/"; }

  /** Paths sharing a prefix are next to each other in the sorted map. */
  std::vector<std::pair<std::string, int>> inside(const std::string& folder) const {
    const std::string start = prefix(folder);
    std::vector<std::pair<std::string, int>> found;
    for (auto it = files_.lower_bound(start); it != files_.end() && it->first.starts_with(start); ++it) found.push_back(*it);
    return found;
  }
};
