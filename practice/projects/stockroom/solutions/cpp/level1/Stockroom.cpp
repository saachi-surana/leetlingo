#include <map>
#include <optional>
#include <string>

class Stockroom {
 public:
  bool addProduct(const std::string& sku, const std::string& category) {
    return products_.try_emplace(sku, Product{category}).second; // false if the key was there already
  }

  std::optional<int> receive(const std::string& sku, int units) {
    Product* p = find(sku);
    if (!p) return std::nullopt;
    return change(*p, units);
  }

  std::optional<int> ship(const std::string& sku, int units) {
    Product* p = find(sku);
    if (!p || p->units < units) return std::nullopt;
    return change(*p, -units);
  }

  std::optional<int> count(const std::string& sku) {
    const Product* p = find(sku);
    if (!p) return std::nullopt;
    return p->units;
  }

 private:
  struct Product {
    std::string category;
    int units = 0;
  };

  std::map<std::string, Product> products_;

  /** A pointer because a reference cannot be "none". The map still owns the product. */
  Product* find(const std::string& sku) {
    const auto it = products_.find(sku);
    return it == products_.end() ? nullptr : &it->second;
  }

  int change(Product& p, int units) {
    p.units += units;
    return p.units;
  }
};
