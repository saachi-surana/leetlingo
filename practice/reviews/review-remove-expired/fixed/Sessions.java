import java.util.ArrayList;
import java.util.List;

/** Tracks when sessions end. */
class Sessions {
  static List<Integer> active(List<Integer> endTimes, int now) {
    List<Integer> ends = new ArrayList<>(endTimes);
    ends.removeIf(end -> end < now);
    return ends;
  }
}
