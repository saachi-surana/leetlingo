#include <optional>
#include <string>

class Stockroom {
 public:
  bool addProduct(const std::string& sku, const std::string& category) {
    // TODO
    return false;
  }

  std::optional<int> receive(const std::string& sku, int units) {
    // TODO
    return std::nullopt;
  }

  std::optional<int> ship(const std::string& sku, int units) {
    // TODO
    return std::nullopt;
  }

  std::optional<int> count(const std::string& sku) {
    // TODO
    return std::nullopt;
  }
};
