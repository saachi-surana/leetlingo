import java.util.*;

class Task3 {
  int cleaned(List<String> grid, String moves) {
    int[][] directions = {{0, 1}, {1, 0}, {0, -1}, {-1, 0}}; // each right turn moves one along
    int facing = 0, r = 0, c = 0;
    Set<List<Integer>> seen = new HashSet<>();
    seen.add(List.of(0, 0));
    for (char m : moves.toCharArray()) {
      if (m == 'R') facing = (facing + 1) % 4;
      else if (m == 'L') facing = (facing + 3) % 4;
      else {
        int nr = r + directions[facing][0], nc = c + directions[facing][1];
        if (nr < 0 || nr >= grid.size() || nc < 0 || nc >= grid.get(0).length() || grid.get(nr).charAt(nc) == '#') continue;
        r = nr;
        c = nc;
        seen.add(List.of(r, c));
      }
    }
    return seen.size();
  }
}
