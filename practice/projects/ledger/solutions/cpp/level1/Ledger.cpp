#include <map>
#include <optional>
#include <string>

class Ledger {
 public:
  bool open(const std::string& id) {
    return accounts_.try_emplace(id).second; // false if the key was there already
  }

  std::optional<int> credit(const std::string& id, int amount) {
    Account* a = find(id);
    if (!a) return std::nullopt;
    a->balance += amount;
    return a->balance;
  }

  std::optional<int> debit(const std::string& id, int amount, const std::string& category) {
    Account* a = find(id);
    if (!a || a->balance < amount) return std::nullopt;
    a->balance -= amount;
    return a->balance;
  }

  std::optional<int> balance(const std::string& id) const {
    const auto it = accounts_.find(id);
    if (it == accounts_.end()) return std::nullopt;
    return it->second.balance;
  }

 private:
  struct Account {
    int balance = 0; // always set numbers: C++ does not promise that they start at 0
  };

  std::map<std::string, Account> accounts_;

  /** A pointer because a reference cannot be "none". The map still owns the account. */
  Account* find(const std::string& id) {
    const auto it = accounts_.find(id);
    return it == accounts_.end() ? nullptr : &it->second;
  }
};
