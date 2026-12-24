import java.util.ArrayList;
import java.util.List;

/** Tracks when sessions end. */
class Sessions {
  static List<Integer> active(List<Integer> endTimes, int now) {
    List<Integer> ends = new ArrayList<>(endTimes);
    for (int i = 0; i < ends.size(); i++) {
      if (ends.get(i) < now) ends.remove(i);
    }
    return ends;
  }
}
