import java.util.*;

/** In-memory full-text search over notes. */
class NoteSearch {
  private final Map<String, String> notes = new HashMap<>();

  void add(String id, String text) {
    notes.put(id, text.toLowerCase());
  }

  boolean remove(String id) {
    return notes.remove(id) != null;
  }

  /** Returns matching notes, best match first. */
  List<String> search(String query) {
    String[] words = query.toLowerCase().split(" ");
    Map<String, Integer> scores = new HashMap<>();
    for (Map.Entry<String, String> note : notes.entrySet()) {
      int score = 0;
      for (String word : words) {
        if (note.getValue().contains(word)) score++;
      }
      if (score > 0) scores.put(note.getKey(), score);
    }
    List<String> ids = new ArrayList<>(scores.keySet());
    ids.sort((a, b) -> scores.get(b) - scores.get(a));
    return ids;
  }
}
