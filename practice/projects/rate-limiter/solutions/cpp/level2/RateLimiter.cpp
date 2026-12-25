#include <algorithm>
#include <map>
#include <optional>
#include <string>
#include <utility>
#include <vector>

class RateLimiter {
 public:
  void configure(const std::string& client, int limit, int window) {
    clients_[client] = Client{limit, window}; // adds the client or replaces it
  }

  bool allow(int time, const std::string& client) {
    const auto it = clients_.find(client);
    if (it == clients_.end() || it->second.remaining(time) <= 0) {
      refusals_[client]++; // a missing key starts at 0
      return false;
    }
    Client& c = it->second; // a reference: changing c changes the map
    c.used++;
    c.allowed[time / c.window * c.window]++;
    return true;
  }

  std::optional<int> remaining(int time, const std::string& client) {
    const auto it = clients_.find(client);
    if (it == clients_.end()) return std::nullopt;
    return it->second.remaining(time);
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
    const std::map<int, int>& totals = it->second.allowed;
    // max_element returns the first of several largest, which is the earliest window.
    const auto best = std::max_element(totals.begin(), totals.end(), [](const auto& a, const auto& b) { return a.second < b.second; });
    if (best == totals.end()) return std::nullopt;
    return best->first;
  }

 private:
  struct Client {
    int limit = 0;
    int window = 1;
    int used = 0;
    int current = 0; // number of the window that "used" belongs to
    std::map<int, int> allowed = {}; // window start -> requests

    int remaining(int time) {
      if (time / window != current) {
        current = time / window;
        used = 0;
      }
      return limit - used;
    }
  };

  std::map<std::string, Client> clients_;
  std::map<std::string, int> refusals_;
};
