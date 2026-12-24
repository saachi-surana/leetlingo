#include <optional>
#include <string>

class JobRunner {
 public:
  bool add(const std::string& job, int priority) {
    // TODO
    return false;
  }

  std::optional<std::string> next() {
    // TODO
    return std::nullopt;
  }

  bool finish(const std::string& job) {
    // TODO
    return false;
  }

  std::optional<std::string> status(const std::string& job) {
    // TODO
    return std::nullopt;
  }
};
