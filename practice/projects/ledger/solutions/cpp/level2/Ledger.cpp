#include <algorithm>
#include <map>
#include <optional>
#include <string>
#include <utility>
#include <vector>

class Ledger {
 public:
  bool open(const std::string& id) {
    return accounts_.try_emplace(id).second; // false if the key was there already
  }

  std::optional<int> credit(const std::string& id, int amount) {
    Account* a = find(id);
    if (!a) return std::nullopt;
    a->balance += amount;
    a->moves++;
    return a->balance;
  }

  std::optional<int> debit(const std::string& id, int amount, const std::string& category) {
    Account* a = find(id);
    if (!a || a->balance < amount) return std::nullopt;
    return spend(*a, amount, category);
  }

  std::optional<int> balance(const std::string& id) const {
    const auto it = accounts_.find(id);
    if (it == accounts_.end()) return std::nullopt;
    return it->second.balance;
  }

  std::vector<std::string> topCategories(const std::string& id, int n) {
    const Account* a = find(id);
    if (!a) return {};
    return top(a->spent, n, true);
  }

  std::vector<std::string> mostActive(int n) const {
    std::map<std::string, int> moves;
    for (const auto& [id, a] : accounts_) moves[id] = a.moves;
    return top(moves, n, false);
  }

 private:
  struct Account {
    int balance = 0; // always set numbers: C++ does not promise that they start at 0
    int moves = 0;
    std::map<std::string, int> spent; // by category
  };

  std::map<std::string, Account> accounts_;

  /** A pointer because a reference cannot be "none". The map still owns the account. */
  Account* find(const std::string& id) {
    const auto it = accounts_.find(id);
    return it == accounts_.end() ? nullptr : &it->second;
  }

  static int spend(Account& a, int amount, const std::string& category) {
    a.balance -= amount;
    a.moves++;
    a.spent[category] += amount; // [] adds a missing key with value 0
    return a.balance;
  }

  /** The n largest counts, as "name" or "name:count". */
  static std::vector<std::string> top(const std::map<std::string, int>& counts, int n, bool showCount) {
    std::vector<std::pair<std::string, int>> rows(counts.begin(), counts.end());
    // The map is in name order, and a stable sort keeps that order among equals.
    std::stable_sort(rows.begin(), rows.end(), [](const auto& a, const auto& b) { return a.second > b.second; });
    std::vector<std::string> out;
    for (const auto& [name, count] : rows) {
      if (static_cast<int>(out.size()) == n) break;
      out.push_back(showCount ? name + ":" + std::to_string(count) : name);
    }
    return out;
  }
};
