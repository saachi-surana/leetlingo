import java.util.*;

class FileStore {
  private static final String CURRENT = "current";
  private TreeMap<String, Integer> files = new TreeMap<>();
  private final Map<String, TreeMap<String, Integer>> snapshots = new HashMap<>();
  private static final int KEEP_SECONDS = 100;

  private record Trashed(int size, int deletedAt) {
    boolean restorableAt(int time) {
      return time < deletedAt + KEEP_SECONDS;
    }
  }

  private final Map<String, Deque<Trashed>> trash = new HashMap<>(); // newest first
  private int now;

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
    return deleteAt(now, path);
  }

  int usage(String folder) {
    return inside(folder).values().stream().mapToInt(Integer::intValue).sum();
  }

  List<String> largest(String folder, int n) {
    return inside(folder).entrySet().stream()
        .sorted(Map.Entry.<String, Integer>comparingByValue(Comparator.reverseOrder()).thenComparing(Map.Entry.comparingByKey()))
        .limit(n)
        .map(e -> e.getKey() + "(" + e.getValue() + ")")
        .toList();
  }

  List<String> children(String folder) {
    int start = prefix(folder).length();
    TreeSet<String> names = new TreeSet<>();
    for (String path : inside(folder).keySet()) {
      int slash = path.indexOf('/', start);
      names.add(slash < 0 ? path.substring(start) : path.substring(start, slash + 1));
    }
    return List.copyOf(names);
  }

  private static String prefix(String folder) {
    return folder.equals("/") ? "/" : folder + "/";
  }

  /** Paths sharing a prefix are next to each other in the sorted map. */
  private SortedMap<String, Integer> inside(String folder) {
    String p = prefix(folder);
    return files.subMap(p, p + Character.MAX_VALUE);
  }

  Integer deleteAt(int time, String path) {
    now = time;
    Integer size = files.remove(path);
    if (size != null) trash.computeIfAbsent(path, k -> new ArrayDeque<>()).push(new Trashed(size, time));
    return size;
  }

  boolean restore(int time, String path) {
    now = time;
    Deque<Trashed> versions = trash.get(path);
    if (files.containsKey(path) || versions == null || versions.isEmpty() || !versions.peek().restorableAt(time)) return false;
    files.put(path, versions.pop().size());
    return true;
  }

  int trashSize(int time) {
    now = time;
    return trash.values().stream().flatMap(Deque::stream).filter(t -> t.restorableAt(time)).mapToInt(Trashed::size).sum();
  }

  Integer snapshot(String name) {
    if (name.equals(CURRENT)) return null;
    snapshots.put(name, new TreeMap<>(files));
    return files.size();
  }

  List<String> diff(String first, String second) {
    Map<String, Integer> a = named(first);
    Map<String, Integer> b = named(second);
    if (a == null || b == null) return null;
    TreeSet<String> paths = new TreeSet<>(a.keySet());
    paths.addAll(b.keySet());
    List<String> out = new ArrayList<>();
    for (String p : paths) {
      if (!a.containsKey(p)) out.add("+" + p);
      else if (!b.containsKey(p)) out.add("-" + p);
      else if (!a.get(p).equals(b.get(p))) out.add("~" + p);
    }
    return out;
  }

  boolean revert(int time, String name) {
    now = time;
    TreeMap<String, Integer> saved = snapshots.get(name);
    if (saved == null) return false;
    for (String path : List.copyOf(files.keySet())) if (!saved.containsKey(path)) deleteAt(time, path);
    files = new TreeMap<>(saved);
    return true;
  }

  private Map<String, Integer> named(String name) {
    return name.equals(CURRENT) ? files : snapshots.get(name);
  }
}
