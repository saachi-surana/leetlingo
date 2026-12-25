#include <cstddef>
#include <string>
#include <vector>

class Task2 {
 public:
  std::vector<std::string> collapse(const std::vector<std::string>& lines) {
    std::vector<std::string> out;
    for (std::size_t i = 0, j = 0; i < lines.size(); i = j) {
      while (j < lines.size() && lines[j] == lines[i]) j++;
      out.push_back(j - i == 1 ? lines[i] : lines[i] + " (x" + std::to_string(j - i) + ")");
    }
    return out;
  }
};
