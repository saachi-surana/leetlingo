#include <optional>
#include <string>

class Ledger {
 public:
  bool open(const std::string& id) {
    // TODO
    return false;
  }

  std::optional<int> credit(const std::string& id, int amount) {
    // TODO
    return std::nullopt;
  }

  std::optional<int> debit(const std::string& id, int amount, const std::string& category) {
    // TODO
    return std::nullopt;
  }

  std::optional<int> balance(const std::string& id) {
    // TODO
    return std::nullopt;
  }
};
