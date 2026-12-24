#include <algorithm>
#include <map>
#include <optional>
#include <string>
#include <utility>
#include <vector>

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
    p->shipped += units;
    return change(*p, -units);
  }

  std::optional<int> count(const std::string& sku) {
    const Product* p = find(sku);
    if (!p) return std::nullopt;
    return p->units;
  }

  std::vector<std::string> lowStock(int below) const {
    Rows rows;
    for (const auto& [sku, p] : products_) {
      if (p.units < below) rows.emplace_back(sku, p.units);
    }
    // The map is in SKU order, and a stable sort keeps that order among equals.
    std::stable_sort(rows.begin(), rows.end(), [](const auto& a, const auto& b) { return a.second < b.second; });
    return format(rows);
  }

  std::vector<std::string> categoryTotals() const {
    std::map<std::string, int> totals;
    for (const auto& [sku, p] : products_) totals[p.category] += p.units; // [] starts a missing key at 0
    Rows rows(totals.begin(), totals.end());
    std::stable_sort(rows.begin(), rows.end(), mostFirst);
    return format(rows);
  }

  std::vector<std::string> bestSellers(int n) const {
    Rows rows;
    for (const auto& [sku, p] : products_) {
      if (p.shipped > 0) rows.emplace_back(sku, p.shipped);
    }
    std::stable_sort(rows.begin(), rows.end(), mostFirst);
    std::vector<std::string> out;
    for (const auto& [sku, shipped] : rows) {
      if (static_cast<int>(out.size()) == n) break;
      out.push_back(sku);
    }
    return out;
  }

 private:
  struct Product {
    std::string category;
    int units = 0;
    int shipped = 0;
  };

  using Rows = std::vector<std::pair<std::string, int>>;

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

  static bool mostFirst(const Rows::value_type& a, const Rows::value_type& b) { return a.second > b.second; }

  static std::vector<std::string> format(const Rows& rows) {
    std::vector<std::string> out;
    for (const auto& [name, count] : rows) out.push_back(name + ":" + std::to_string(count));
    return out;
  }
};
