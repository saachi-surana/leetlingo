import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Keeps the latest files, oldest first. */
class RecentFiles {
  private final Map<String, Boolean> files;

  RecentFiles(int limit) {
    files = new LinkedHashMap<>(16, 0.75f, true) {
      @Override
      protected boolean removeEldestEntry(Map.Entry<String, Boolean> eldest) {
        return size() > limit;
      }
    };
  }

  void open(String file) {
    files.put(file, true);
  }

  List<String> list() {
    return new ArrayList<>(files.keySet());
  }
}
