#include <algorithm>
#include <string>
#include <unordered_map>

class Task4 {
 public:
  int longestBalanced(const std::string& days) {
    std::unordered_map<int, int> firstSeen{{0, 0}}; // work minus rest -> earliest position
    int balance = 0;
    int best = 0;
    int position = 0;
    for (const char day : days) {
      position++;
      balance += day == 'W' ? 1 : -1;
      // Adds the balance only if it is new; "it" is its entry either way.
      const auto [it, added] = firstSeen.try_emplace(balance, position);
      if (!added) best = std::max(best, position - it->second);
    }
    return best;
  }
};
