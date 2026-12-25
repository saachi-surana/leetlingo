import java.util.*;

class Task3 {
  List<Integer> ringSums(List<List<Integer>> grid) {
    int rows = grid.size(), cols = grid.get(0).size();
    Integer[] sums = new Integer[(Math.min(rows, cols) + 1) / 2];
    Arrays.fill(sums, 0);
    for (int r = 0; r < rows; r++) {
      for (int c = 0; c < cols; c++) {
        // A cell's ring is its distance to the nearest edge.
        int ring = Math.min(Math.min(r, rows - 1 - r), Math.min(c, cols - 1 - c));
        sums[ring] += grid.get(r).get(c);
      }
    }
    return List.of(sums);
  }
}
