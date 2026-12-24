#include <map>
#include <optional>
#include <string>

class RateLimiter {
 public:
  void configure(const std::string& client, int limit, int window) {
    clients_[client] = Client{limit, window}; // adds the client or replaces it
  }

  bool allow(int time, const std::string& client) {
    const auto it = clients_.find(client);
    if (it == clients_.end() || it->second.remaining(time) <= 0) return false;
    it->second.used++;
    return true;
  }

  std::optional<int> remaining(int time, const std::string& client) {
    const auto it = clients_.find(client);
    if (it == clients_.end()) return std::nullopt;
    return it->second.remaining(time);
  }

 private:
  struct Client {
    int limit = 0;
    int window = 1;
    int used = 0;
    int current = 0; // number of the window that "used" belongs to

    int remaining(int time) {
      if (time / window != current) {
        current = time / window;
        used = 0;
      }
      return limit - used;
    }
  };

  std::map<std::string, Client> clients_;
};
