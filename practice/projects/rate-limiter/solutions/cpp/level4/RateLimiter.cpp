#include <algorithm>
#include <map>
#include <optional>
#include <string>
#include <utility>
#include <vector>

class RateLimiter {
 public:
  void configure(const std::string& client, int limit, int window) {
    clients_[client].own = Limit{limit, window, false}; // [] adds a missing client
  }

  bool allow(int time, const std::string& client) {
    return allowCost(time, client, 1);
  }

  std::optional<int> remaining(int time, const std::string& client) {
    const auto limits = limitsOf(client);
    if (limits.empty()) return std::nullopt;
    int least = limits[0]->remaining(time);
    for (const Limit* l : limits) least = std::min(least, l->remaining(time));
    return least;
  }

  int refused(const std::string& client) const {
    const auto it = refusals_.find(client); // [] would add the client, and is not allowed in a const method
    return it == refusals_.end() ? 0 : it->second;
  }

  std::vector<std::string> noisiest(int n) const {
    std::vector<std::pair<std::string, int>> rows(refusals_.begin(), refusals_.end());
    // The map is in name order, and a stable sort keeps that order among equals.
    std::stable_sort(rows.begin(), rows.end(), [](const auto& a, const auto& b) { return a.second > b.second; });
    std::vector<std::string> out;
    for (const auto& [client, count] : rows) {
      if (static_cast<int>(out.size()) == n) break;
      out.push_back(client + ":" + std::to_string(count));
    }
    return out;
  }

  std::optional<int> busiestWindow(const std::string& client) const {
    const auto it = clients_.find(client);
    if (it == clients_.end()) return std::nullopt;
    const Limit& own = it->second.own;
    std::map<int, int> totals; // window start -> units
    for (const Use& u : own.uses) totals[u.time / own.window * own.window] += u.cost;
    // max_element returns the first of several largest, which is the earliest window.
    const auto best = std::max_element(totals.begin(), totals.end(), [](const auto& a, const auto& b) { return a.second < b.second; });
    if (best == totals.end()) return std::nullopt;
    return best->first;
  }

  void configureSliding(const std::string& client, int limit, int window) {
    clients_[client].own = Limit{limit, window, true};
  }

  bool allowCost(int time, const std::string& client, int cost) {
    const auto limits = limitsOf(client);
    if (limits.empty() || std::any_of(limits.begin(), limits.end(), [&](const Limit* l) { return l->remaining(time) < cost; })) {
      refusals_[client]++; // a missing key starts at 0
      return false;
    }
    const Use use{time, cost, nextId_++, clients_[client].group};
    for (Limit* l : limits) l->uses.push_back(use);
    return true;
  }

  std::optional<int> retryAfter(int time, const std::string& client, int cost) {
    const auto limits = limitsOf(client);
    if (limits.empty()) return std::nullopt;
    int opens = time;
    for (const Limit* l : limits) {
      if (cost > l->limit) return std::nullopt;
      // With nothing else sent, room only grows, so the later opening suits both.
      opens = std::max(opens, l->opensAt(time, cost));
    }
    return opens - time;
  }

  void configureGroup(const std::string& group, int limit, int window) {
    groups_[group] = Limit{limit, window, true};
  }

  bool join(const std::string& client, const std::string& group) {
    const auto it = clients_.find(client);
    if (it == clients_.end() || !groups_.contains(group)) return false;
    it->second.group = group;
    return true;
  }

  int refund(int time, const std::string& client) {
    const auto it = clients_.find(client);
    if (it == clients_.end() || it->second.own.uses.empty()) return 0;
    Limit& own = it->second.own;
    const Use last = own.uses.back(); // a copy, because pop_back destroys the original
    if (own.leaves(last) <= time) return 0;
    own.uses.pop_back();
    if (last.group) {
      // Finds nothing if the group was configured again since.
      std::erase_if(groups_[*last.group].uses, [&](const Use& u) { return u.id == last.id; });
    }
    return last.cost;
  }

 private:
  /** One allowed request. */
  struct Use {
    int time;
    int cost;
    int id; // the client and its group each hold a copy; the id connects them
    std::optional<std::string> group; // the group it was also charged to, if any
  };

  /** A limit in units per window, fixed or sliding. */
  struct Limit {
    int limit = 0;
    int window = 1;
    bool sliding = false;
    std::vector<Use> uses = {}; // oldest first

    /** The time at which a use stops counting. */
    int leaves(const Use& u) const { return sliding ? u.time + window : (u.time / window + 1) * window; }

    int remaining(int time) const {
      int free = limit;
      for (const Use& u : uses) {
        if (leaves(u) > time) free -= u.cost;
      }
      return free;
    }

    /** The first time from "time" on at which "cost" fits. Needs cost <= limit. */
    int opensAt(int time, int cost) const {
      int free = remaining(time);
      int at = time;
      for (const Use& u : uses) {
        if (free >= cost) break;
        if (leaves(u) <= time) continue;
        free += u.cost;
        at = leaves(u);
      }
      return at;
    }
  };

  struct Client {
    Limit own;
    std::optional<std::string> group;
  };

  std::map<std::string, Client> clients_;
  std::map<std::string, int> refusals_;
  std::map<std::string, Limit> groups_;
  int nextId_ = 0;

  /** The client's own limit, then its group's. Empty if not configured. */
  std::vector<Limit*> limitsOf(const std::string& client) {
    std::vector<Limit*> limits; // pointers, because these limits must be changed, not copied
    const auto it = clients_.find(client);
    if (it == clients_.end()) return limits;
    limits.push_back(&it->second.own);
    if (it->second.group) limits.push_back(&groups_.at(*it->second.group));
    return limits;
  }
};
