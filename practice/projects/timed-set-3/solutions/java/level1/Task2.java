import java.util.*;

class Task2 {
  List<String> freeTime(List<String> meetings) {
    List<String> sorted = new ArrayList<>(meetings);
    sorted.add("17:00-17:00"); // closes the last gap
    Collections.sort(sorted); // zero-padded times sort as text
    List<String> gaps = new ArrayList<>();
    String free = "09:00";
    for (String m : sorted) {
      String start = m.substring(0, 5), end = m.substring(6);
      if (start.compareTo("17:00") > 0) break;
      if (start.compareTo(free) > 0) gaps.add(free + "-" + start);
      if (end.compareTo(free) > 0) free = end;
    }
    return gaps;
  }
}
