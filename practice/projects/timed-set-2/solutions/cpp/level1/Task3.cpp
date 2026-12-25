#include <algorithm>
#include <vector>

class Task3 {
 public:
  std::vector<int> ringSums(const std::vector<std::vector<int>>& grid) {
    // size() is unsigned; as ints, subtractions below 0 behave as expected.
    const int rows = static_cast<int>(grid.size());
    const int cols = static_cast<int>(grid[0].size());
    std::vector<int> sums((std::min(rows, cols) + 1) / 2); // all 0
    for (int r = 0; r < rows; r++) {
      for (int c = 0; c < cols; c++) {
        // A cell's ring is its distance to the nearest edge.
        const int ring = std::min({r, rows - 1 - r, c, cols - 1 - c});
        sums[ring] += grid[r][c];
      }
    }
    return sums;
  }
};
