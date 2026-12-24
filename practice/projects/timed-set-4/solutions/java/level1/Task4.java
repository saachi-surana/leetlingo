import java.util.*;

class Task4 {
  int longestFresh(List<Integer> songs, int limit) {
    Map<Integer, Integer> plays = new HashMap<>();
    int best = 0;
    int left = 0;
    for (int right = 0; right < songs.size(); right++) {
      int song = songs.get(right);
      plays.merge(song, 1, Integer::sum);
      while (plays.get(song) > limit) plays.merge(songs.get(left++), -1, Integer::sum);
      best = Math.max(best, right - left + 1);
    }
    return best;
  }
}
