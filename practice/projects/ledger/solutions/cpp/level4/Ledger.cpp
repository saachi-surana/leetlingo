#include <algorithm>
#include <iterator>
#include <map>
#include <optional>
#include <string>
#include <utility>
#include <vector>

class Ledger {
 public:
  bool open(const std::string& id) {
    return accounts_.try_emplace(id, Account{id}).second; // false if the key was there already
  }

  std::optional<int> credit(const std::string& id, int amount) {
    return creditAt(now_, id, amount) ? balance(id) : std::nullopt;
  }

  std::optional<int> debit(const std::string& id, int amount, const std::string& category) {
    return debitAt(now_, id, amount, category) ? balance(id) : std::nullopt;
  }

  std::optional<int> balance(const std::string& id) const {
    const auto it = accounts_.find(id);
    if (it == accounts_.end()) return std::nullopt;
    return it->second.balance;
  }

  std::vector<std::string> topCategories(const std::string& id, int n) {
    const Account* a = find(id);
    if (!a) return {};
    std::map<std::string, int> spent;
    for (const auto& [entryId, e] : entries_) {
      if (e.account == a && !e.reversed && !e.isCredit()) spent[*e.category] += e.amount;
    }
    return top(spent, n, true);
  }

  std::vector<std::string> mostActive(int n) const {
    std::map<std::string, int> moves;
    for (const auto& [id, account] : accounts_) moves[id] = 0;
    for (const auto& [entryId, e] : entries_) {
      if (!e.reversed) moves[e.account->id]++;
    }
    return top(moves, n, false);
  }

  std::optional<std::string> placeHold(int time, const std::string& id, int amount, int ttl) {
    now_ = time;
    Account* a = find(id);
    if (!a || available(*a) < amount) return std::nullopt;
    const std::string holdId = "h" + std::to_string(holds_.size() + 1);
    holds_[holdId] = Hold{a, amount, time + ttl};
    return holdId;
  }

  std::optional<int> capture(int time, const std::string& holdId, const std::string& category) {
    now_ = time;
    const auto it = holds_.find(holdId);
    if (it == holds_.end() || !it->second.liveAt(time)) return std::nullopt;
    Hold& h = it->second; // a reference: changing h changes the map
    h.captured = true;
    record(Entry{h.account, h.amount, category});
    return h.account->balance;
  }

  std::optional<int> available(int time, const std::string& id) {
    now_ = time;
    const Account* a = find(id);
    if (!a) return std::nullopt;
    return available(*a);
  }

  std::optional<std::string> creditAt(int time, const std::string& id, int amount) {
    now_ = time;
    Account* a = find(id);
    if (!a) return std::nullopt;
    return record(Entry{a, amount, std::nullopt});
  }

  std::optional<std::string> debitAt(int time, const std::string& id, int amount, const std::string& category) {
    now_ = time;
    Account* a = find(id);
    if (!a || available(*a) < amount) return std::nullopt;
    return record(Entry{a, amount, category});
  }

  bool reverse(int time, const std::string& entryId) {
    now_ = time;
    const auto it = entries_.find(entryId);
    if (it == entries_.end()) return false;
    Entry& e = it->second;
    if (e.reversed || (e.isCredit() && available(*e.account) < e.amount)) return false;
    e.reversed = true;
    move(*e.account, e.isCredit() ? -e.amount : e.amount);
    return true;
  }

  std::optional<int> balanceAt(const std::string& id, int time) {
    const Account* a = find(id);
    if (!a) return std::nullopt;
    // The last change at or before "time" is the one just before the first later one.
    const auto later = a->history.upper_bound(time);
    return later == a->history.begin() ? 0 : std::prev(later)->second;
  }

 private:
  struct Account {
    std::string id;
    int balance = 0; // always set numbers: C++ does not promise that they start at 0
    std::map<int, int> history = {}; // time -> balance at the end of that second
  };

  struct Hold {
    Account* account = nullptr; // safe: adding to a std::map never moves its elements
    int amount = 0;
    int expires = 0;
    bool captured = false;

    bool liveAt(int time) const { return !captured && time < expires; }
  };

  /** One credit (no category) or debit. */
  struct Entry {
    Account* account = nullptr;
    int amount = 0;
    std::optional<std::string> category;
    bool reversed = false;

    bool isCredit() const { return !category; }
  };

  std::map<std::string, Account> accounts_;
  std::map<std::string, Entry> entries_;
  std::map<std::string, Hold> holds_;
  int now_ = 0;

  /** A pointer because a reference cannot be "none". The map still owns the account. */
  Account* find(const std::string& id) {
    const auto it = accounts_.find(id);
    return it == accounts_.end() ? nullptr : &it->second;
  }

  int available(const Account& a) const {
    int free = a.balance;
    for (const auto& [id, h] : holds_) {
      if (h.account == &a && h.liveAt(now_)) free -= h.amount;
    }
    return free;
  }

  std::string record(const Entry& e) {
    const std::string id = "e" + std::to_string(entries_.size() + 1);
    entries_[id] = e;
    move(*e.account, e.isCredit() ? e.amount : -e.amount);
    return id;
  }

  void move(Account& a, int delta) {
    a.balance += delta;
    a.history[now_] = a.balance;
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
