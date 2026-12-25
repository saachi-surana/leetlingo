import java.util.List;

/** Splits a list of items into fixed-size pages. */
class Pager {
  static int pageCount(List<String> items, int pageSize) {
    return (items.size() + pageSize - 1) / pageSize;
  }

  static List<String> page(List<String> items, int pageSize, int number) {
    int start = (number - 1) * pageSize;
    if (start >= items.size()) return List.of();
    return items.subList(start, Math.min(start + pageSize, items.size()));
  }
}
