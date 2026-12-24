import java.util.*;

class Task2 {
  List<String> collapse(List<String> lines) {
    List<String> out = new ArrayList<>();
    for (int i = 0, j; i < lines.size(); i = j) {
      for (j = i; j < lines.size() && lines.get(j).equals(lines.get(i)); ) j++;
      out.add(j - i == 1 ? lines.get(i) : lines.get(i) + " (x" + (j - i) + ")");
    }
    return out;
  }
}
