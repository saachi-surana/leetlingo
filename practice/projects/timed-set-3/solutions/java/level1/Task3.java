import java.util.*;

class Task3 {
  List<String> settle(List<String> grid) {
    char[][] g = grid.stream().map(String::toCharArray).toArray(char[][]::new);
    for (int c = 0; c < g[0].length; c++) {
      int floor = g.length - 1; // the lowest open cell for the next block
      for (int r = g.length - 1; r >= 0; r--) {
        if (g[r][c] == '*') {
          floor = r - 1;
        } else if (g[r][c] == '#') {
          g[r][c] = '.';
          g[floor--][c] = '#';
        }
      }
    }
    return Arrays.stream(g).map(String::new).toList();
  }
}
