import java.util.*;
import java.util.regex.*;

/** In-memory full-text search over notes. */
class NoteSearch {
  private static final Pattern WORD = Pattern.compile("[\\p{L}\\p{N}]+");

  private final Map<String, List<String>> notes = new TreeMap<>(); // id -> its words, in order

  void add(String id, String text) {
    notes.put(id, words(text));
  }

  boolean remove(String id) {
    return notes.remove(id) != null;
  }

  List<String> search(String query) {
    Set<String> wanted = new HashSet<>(words(query));
    Map<String, Integer> scores = new HashMap<>();
    notes.forEach((id, words) -> {
      int total = 0;
      for (String w : wanted) {
        int count = Collections.frequency(words, w);
        if (count == 0) return;
        total += count;
      }
      scores.put(id, total);
    });
    if (wanted.isEmpty()) return List.of();
    return scores.keySet().stream().sorted(Comparator.comparingInt((String id) -> -scores.get(id)).thenComparing(id -> id)).toList();
  }

  private static List<String> words(String text) {
    return WORD.matcher(text.toLowerCase()).results().map(MatchResult::group).toList();
  }
}
