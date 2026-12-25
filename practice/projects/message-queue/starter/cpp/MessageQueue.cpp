#include <optional>
#include <string>

class MessageQueue {
 public:
  bool createTopic(const std::string& topic) {
    // TODO
    return false;
  }

  std::optional<int> publish(const std::string& topic, const std::string& message) {
    // TODO
    return std::nullopt;
  }

  std::optional<std::string> poll(const std::string& topic, const std::string& consumer) {
    // TODO
    return std::nullopt;
  }

  std::optional<std::string> peek(const std::string& topic, const std::string& consumer) {
    // TODO
    return std::nullopt;
  }
};
