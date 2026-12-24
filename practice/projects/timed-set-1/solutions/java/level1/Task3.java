import java.util.List;

class Task3 {
  int paintedCells(int rows, int cols, List<List<Integer>> strokes, int color) {
    // Remember only the latest stroke on each row and column.
    int[] rowTime = new int[rows], rowColor = new int[rows], colTime = new int[cols], colColor = new int[cols];
    int time = 0;
    for (List<Integer> s : strokes) {
      time++;
      int[] times = s.get(0) == 0 ? rowTime : colTime;
      int[] colors = s.get(0) == 0 ? rowColor : colColor;
      times[s.get(1)] = time;
      colors[s.get(1)] = s.get(2);
    }
    int count = 0;
    for (int r = 0; r < rows; r++) {
      for (int c = 0; c < cols; c++) {
        if ((rowTime[r] >= colTime[c] ? rowColor[r] : colColor[c]) == color) count++;
      }
    }
    return count;
  }
}
