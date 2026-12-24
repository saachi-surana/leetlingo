import java.util.*;

class FileStore {
  private final Map<String, Integer> files = new HashMap<>();

  Integer put(String path, int size) {
    return files.put(path, size);
  }

  Integer size(String path) {
    return files.get(path);
  }

  boolean move(String from, String to) {
    if (!files.containsKey(from) || files.containsKey(to)) return false;
    files.put(to, files.remove(from));
    return true;
  }

  Integer delete(String path) {
    return files.remove(path);
  }
}
