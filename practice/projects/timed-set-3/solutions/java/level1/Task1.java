import java.util.List;

class Task1 {
  int risingCodes(List<Integer> codes) {
    int count = 0;
    for (int code : codes) {
      int right = 10;
      while (code > 0 && code % 10 < right) {
        right = code % 10;
        code /= 10;
      }
      if (code == 0) count++;
    }
    return count;
  }
}
