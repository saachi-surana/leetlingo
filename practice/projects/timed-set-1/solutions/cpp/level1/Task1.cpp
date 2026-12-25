#include <algorithm>
#include <vector>

class Task1 {
 public:
  int longestStreak(const std::vector<int>& steps, int goal) {
    int best = 0;
    int run = 0;
    for (const int s : steps) {
      run = s >= goal ? run + 1 : 0;
      best = std::max(best, run);
    }
    return best;
  }
};
