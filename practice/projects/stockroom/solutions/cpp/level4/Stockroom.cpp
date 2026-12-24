#include <algorithm>
#include <map>
#include <optional>
#include <string>
#include <utility>
#include <vector>

class Stockroom {
 public:
  bool addProduct(const std::string& sku, const std::string& category) {
    return !find(sku) && products_.try_emplace(sku, Product{category}).second;
  }

  std::optional<int> receive(const std::string& sku, int units) {
    Product* p = find(sku);
    if (!p) return std::nullopt;
    return change(*p, units);
  }

  std::optional<int> ship(const std::string& sku, int units) {
    Product* p = find(sku);
    if (!p || free(*p) < units) return std::nullopt;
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

  bool reserve(int time, const std::string& order, const std::string& sku, int units, int ttl) {
    now_ = time;
    Product* p = find(sku);
    if (!p || free(*p) < units) return false;
    p->reservations.push_back({order, units, time + ttl});
    return true;
  }

  int confirm(int time, const std::string& order) {
    now_ = time;
    int total = 0;
    for (auto& [sku, p] : products_) { // auto&, not auto: a copy would lose the changes
      const int units = release(p, order);
      p.shipped += units;
      change(p, -units);
      total += units;
    }
    return total;
  }

  int cancel(int time, const std::string& order) {
    now_ = time;
    int total = 0;
    for (auto& [sku, p] : products_) total += release(p, order);
    return total;
  }

  std::optional<int> free(int time, const std::string& sku) {
    now_ = time;
    Product* p = find(sku);
    if (!p) return std::nullopt;
    return free(*p);
  }

  bool merge(int time, const std::string& from, const std::string& into) {
    now_ = time;
    const std::string source = resolve(from);
    const std::string target = resolve(into);
    Product* a = find(source);
    Product* b = find(target);
    if (!a || !b || a == b) return false;
    b->shipped += a->shipped;
    b->reservations.insert(b->reservations.end(), a->reservations.begin(), a->reservations.end());
    change(*b, a->units);
    mergedInto_[source] = target;
    products_.erase(source); // last, because "a" points into the map
    return true;
  }

  std::optional<int> stocktake(int time, const std::string& sku, int counted) {
    now_ = time;
    Product* p = find(sku);
    if (!p) return std::nullopt;
    const int difference = counted - p->units;
    change(*p, difference);
    while (free(*p) < 0) p->reservations.pop_back();
    return difference;
  }

  std::vector<std::string> history(const std::string& sku) {
    const Product* p = find(sku);
    std::vector<std::string> out;
    if (!p) return out;
    for (const auto& [time, units] : p->history) out.push_back(std::to_string(time) + ":" + std::to_string(units));
    return out;
  }

 private:
  struct Reservation {
    std::string order;
    int units;
    int expires;
  };

  struct Product {
    std::string category;
    int units = 0;
    int shipped = 0;
    std::vector<Reservation> reservations = {}; // oldest first
    std::map<int, int> history = {}; // time -> units
  };

  using Rows = std::vector<std::pair<std::string, int>>;

  std::map<std::string, Product> products_;
  std::map<std::string, std::string> mergedInto_;
  int now_ = 0;

  /** The name a SKU goes by now, after any merges. */
  std::string resolve(std::string sku) const {
    for (auto it = mergedInto_.find(sku); it != mergedInto_.end(); it = mergedInto_.find(sku)) sku = it->second;
    return sku;
  }

  /** A pointer because a reference cannot be "none". The map still owns the product. */
  Product* find(const std::string& sku) {
    const auto it = products_.find(resolve(sku));
    return it == products_.end() ? nullptr : &it->second;
  }

  int free(Product& p) const {
    std::erase_if(p.reservations, [&](const Reservation& r) { return r.expires <= now_; });
    int units = p.units;
    for (const Reservation& r : p.reservations) units -= r.units;
    return units;
  }

  /** Drop an order's live reservations on one product; returns their units. */
  int release(Product& p, const std::string& order) const {
    const int before = free(p);
    std::erase_if(p.reservations, [&](const Reservation& r) { return r.order == order; });
    return free(p) - before;
  }

  int change(Product& p, int units) {
    p.units += units;
    if (units != 0) p.history[now_] = p.units;
    return p.units;
  }

  static bool mostFirst(const Rows::value_type& a, const Rows::value_type& b) { return a.second > b.second; }

  static std::vector<std::string> format(const Rows& rows) {
    std::vector<std::string> out;
    for (const auto& [name, count] : rows) out.push_back(name + ":" + std::to_string(count));
    return out;
  }
};
