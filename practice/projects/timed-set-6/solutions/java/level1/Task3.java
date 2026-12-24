import java.util.*;

class Task3 {
  int litCells(List<String> grid) {
    int r = 0, c = 0, dr = 0, dc = 1;
    Set<Integer> lit = new HashSet<>();
    // Light paths can be followed backwards, so a beam from outside never loops.
    while (r >= 0 && r < grid.size() && c >= 0 && c < grid.get(0).length()) {
      lit.add(r * 1000 + c);
      char cell = grid.get(r).charAt(c);
      int oldDr = dr;
      if (cell == '/') {
        dr = -dc;
        dc = -oldDr;
      } else if (cell == 'N') {
        dr = dc;
        dc = oldDr;
      }
      r += dr;
      c += dc;
    }
    return lit.size();
  }
}
