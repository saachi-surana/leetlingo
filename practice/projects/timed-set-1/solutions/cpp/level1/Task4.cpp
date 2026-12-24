#include <unordered_map>
#include <vector>

class Task4 {
 public:
  int countPairs(const std::vector<int>& temps, int gap) {
    std::unordered_map<int, int> seen;
    // Reading with [] would add every missing key, so look with find.
    const auto count = [&](int t) {
      const auto it = seen.find(t);
      return it == seen.end() ? 0 : it->second;
    };
    int pairs = 0;
    for (const int t : temps) {
      pairs += count(t - gap);
      if (gap != 0) pairs += count(t + gap);
      seen[t]++;
    }
    return pairs;
  }
};
