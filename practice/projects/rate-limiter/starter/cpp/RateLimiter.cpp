#include <optional>
#include <string>

class RateLimiter {
 public:
  void configure(const std::string& client, int limit, int window) {
    // TODO
  }

  bool allow(int time, const std::string& client) {
    // TODO
    return false;
  }

  std::optional<int> remaining(int time, const std::string& client) {
    // TODO
    return std::nullopt;
  }
};
