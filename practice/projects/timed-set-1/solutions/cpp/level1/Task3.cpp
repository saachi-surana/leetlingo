#include <vector>

class Task3 {
 public:
  int paintedCells(int rows, int cols, const std::vector<std::vector<int>>& strokes, int color) {
    // Remember only the latest stroke on each row and column.
    struct Stroke {
      int time = 0;
      int color = 0;
    };
    std::vector<Stroke> byRow(rows);
    std::vector<Stroke> byCol(cols);
    int time = 0;
    for (const std::vector<int>& s : strokes) {
      time++;
      std::vector<Stroke>& line = s[0] == 0 ? byRow : byCol; // a reference, so this changes the original
      line[s[1]] = Stroke{time, s[2]};
    }
    int count = 0;
    for (const Stroke& row : byRow) {
      for (const Stroke& col : byCol) {
        if ((row.time >= col.time ? row.color : col.color) == color) count++;
      }
    }
    return count;
  }
};
