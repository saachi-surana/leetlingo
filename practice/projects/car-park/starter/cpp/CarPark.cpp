#include <optional>
#include <string>

class CarPark {
 public:
  bool addSpace(const std::string& id, const std::string& size) {
    // TODO
    return false;
  }

  std::optional<std::string> park(int time, const std::string& plate, const std::string& size) {
    // TODO
    return std::nullopt;
  }

  std::optional<int> leave(int time, const std::string& plate) {
    // TODO
    return std::nullopt;
  }

  std::optional<std::string> find(const std::string& plate) {
    // TODO
    return std::nullopt;
  }
};
