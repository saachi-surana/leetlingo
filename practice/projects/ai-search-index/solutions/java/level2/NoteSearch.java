import java.util.*;
import java.util.regex.*;

/** In-memory full-text search over notes. */
class NoteSearch {
  private static final Pattern WORD = Pattern.compile("[\\p{L}\\p{N}]+");
  private static final Pattern PART = Pattern.compile("\"([^\"]*)\"|([\\p{L}\\p{N}]+)(\\*?)");

  private final Map<String, List<String>> notes = new TreeMap<>(); // id -> its words, in order

  void add(String id, String text) {
    notes.put(id, words(text));
  }

  boolean remove(String id) {
    return notes.remove(id) != null;
  }

  List<String> search(String query) {
    Set<List<String>> wanted = parse(query);
    Map<String, Integer> scores = new HashMap<>();
    notes.forEach((id, words) -> {
      int total = 0;
      for (List<String> phrase : wanted) {
        int count = count(words, phrase);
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

  /** Each part of a query as a list of words. A prefix is one word ending in *. */
  private static Set<List<String>> parse(String query) {
    Set<List<String>> parts = new HashSet<>();
    PART.matcher(query.toLowerCase()).results().forEach(m -> {
      List<String> part = m.group(1) == null ? List.of(m.group(2) + m.group(3)) : words(m.group(1));
      if (!part.isEmpty()) parts.add(part);
    });
    return parts;
  }

  /** How many places in the note match a part of the query. */
  private static int count(List<String> words, List<String> part) {
    String first = part.get(0);
    if (first.endsWith("*")) {
      String start = first.substring(0, first.length() - 1);
      return (int) words.stream().filter(w -> w.startsWith(start)).count();
    }
    int count = 0;
    for (int i = 0; i + part.size() <= words.size(); i++) if (words.subList(i, i + part.size()).equals(part)) count++;
    return count;
  }

  List<String> suggest(String start, int n) {
    Map<String, Integer> counts = new HashMap<>();
    String prefix = start.toLowerCase();
    for (List<String> words : notes.values()) for (String w : words) if (w.startsWith(prefix)) counts.merge(w, 1, Integer::sum);
    return counts.keySet().stream().sorted(Comparator.comparingInt((String w) -> -counts.get(w)).thenComparing(w -> w)).limit(n).toList();
  }
}
