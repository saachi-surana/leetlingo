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
    const auto it = clients_.find(client);
    if (it == clients_.end()) return std::nullopt;
    return it->second.own.remaining(time);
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
    const auto it = clients_.find(client);
    if (it == clients_.end() || it->second.own.remaining(time) < cost) {
      refusals_[client]++; // a missing key starts at 0
      return false;
    }
    it->second.own.uses.push_back({time, cost});
    return true;
  }

  std::optional<int> retryAfter(int time, const std::string& client, int cost) {
    const auto it = clients_.find(client);
    if (it == clients_.end() || cost > it->second.own.limit) return std::nullopt;
    return it->second.own.opensAt(time, cost) - time;
  }

 private:
  /** One allowed request. */
  struct Use {
    int time;
    int cost;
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
  };

  std::map<std::string, Client> clients_;
  std::map<std::string, int> refusals_;
};
