import java.util.*;

class Task3 {
  int islands(List<List<Integer>> heights, int level) {
    int rows = heights.size(), cols = heights.get(0).size();
    boolean[][] seen = new boolean[rows][cols];
    int count = 0;
    for (int r = 0; r < rows; r++) {
      for (int c = 0; c < cols; c++) {
        if (seen[r][c] || heights.get(r).get(c) <= level) continue;
        count++;
        Deque<int[]> stack = new ArrayDeque<>(List.of(new int[] {r, c}));
        seen[r][c] = true;
        while (!stack.isEmpty()) {
          int[] at = stack.pop();
          for (int[] d : new int[][] {{0, 1}, {1, 0}, {0, -1}, {-1, 0}}) {
            int nr = at[0] + d[0], nc = at[1] + d[1];
            if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || seen[nr][nc] || heights.get(nr).get(nc) <= level) continue;
            seen[nr][nc] = true;
            stack.push(new int[] {nr, nc});
          }
        }
      }
    }
    return count;
  }
}
