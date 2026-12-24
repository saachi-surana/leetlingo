import java.util.*;
import java.util.function.ToIntFunction;

class Stockroom {
  private static class Product {
    final String sku;
    final String category;
    int units;
    int shipped;
    final List<Reservation> reservations = new ArrayList<>(); // oldest first
    final TreeMap<Integer, Integer> history = new TreeMap<>();

    Product(String sku, String category) {
      this.sku = sku;
      this.category = category;
    }

    int free(int time) {
      reservations.removeIf(r -> r.expires <= time);
      return units - reservations.stream().mapToInt(r -> r.units).sum();
    }
  }

  private record Reservation(String order, int units, int expires) {}

  private final Map<String, Product> products = new HashMap<>();
  private int now;
  private final Map<String, String> mergedInto = new HashMap<>();

  boolean addProduct(String sku, String category) {
    return find(sku) == null && products.put(sku, new Product(sku, category)) == null;
  }

  Integer receive(String sku, int units) {
    Product p = find(sku);
    return p == null ? null : change(p, units);
  }

  Integer ship(String sku, int units) {
    Product p = find(sku);
    if (p == null || p.free(now) < units) return null;
    p.shipped += units;
    return change(p, -units);
  }

  Integer count(String sku) {
    Product p = find(sku);
    return p == null ? null : p.units;
  }

  private Product find(String sku) {
    while (mergedInto.containsKey(sku)) sku = mergedInto.get(sku);
    return products.get(sku);
  }

  private int change(Product p, int units) {
    p.units += units;
    if (units != 0) p.history.put(now, p.units);
    return p.units;
  }

  List<String> lowStock(int below) {
    return products.values().stream()
        .filter(p -> p.units < below)
        .sorted(Comparator.comparingInt((Product p) -> p.units).thenComparing(p -> p.sku))
        .map(p -> p.sku + ":" + p.units)
        .toList();
  }

  List<String> categoryTotals() {
    Map<String, Integer> totals = new HashMap<>();
    for (Product p : products.values()) totals.merge(p.category, p.units, Integer::sum);
    return totals.entrySet().stream()
        .sorted(Map.Entry.<String, Integer>comparingByValue(Comparator.reverseOrder()).thenComparing(Map.Entry.comparingByKey()))
        .map(e -> e.getKey() + ":" + e.getValue())
        .toList();
  }

  List<String> bestSellers(int n) {
    ToIntFunction<Product> shipped = p -> p.shipped;
    return products.values().stream()
        .filter(p -> p.shipped > 0)
        .sorted(Comparator.comparingInt(shipped).reversed().thenComparing(p -> p.sku))
        .limit(n)
        .map(p -> p.sku)
        .toList();
  }

  boolean reserve(int time, String order, String sku, int units, int ttl) {
    now = time;
    Product p = find(sku);
    if (p == null || p.free(time) < units) return false;
    p.reservations.add(new Reservation(order, units, time + ttl));
    return true;
  }

  int confirm(int time, String order) {
    now = time;
    int total = 0;
    for (Product p : products.values()) {
      int units = release(p, order);
      p.shipped += units;
      change(p, -units);
      total += units;
    }
    return total;
  }

  int cancel(int time, String order) {
    now = time;
    return products.values().stream().mapToInt(p -> release(p, order)).sum();
  }

  Integer free(int time, String sku) {
    now = time;
    Product p = find(sku);
    return p == null ? null : p.free(time);
  }

  /** Drop an order's live reservations on one product; returns their units. */
  private int release(Product p, String order) {
    int before = p.free(now);
    p.reservations.removeIf(r -> r.order().equals(order));
    return p.free(now) - before;
  }

  boolean merge(int time, String from, String into) {
    now = time;
    Product a = find(from);
    Product b = find(into);
    if (a == null || b == null || a == b) return false;
    products.remove(a.sku);
    mergedInto.put(a.sku, b.sku);
    b.shipped += a.shipped;
    b.reservations.addAll(a.reservations);
    change(b, a.units);
    return true;
  }

  Integer stocktake(int time, String sku, int counted) {
    now = time;
    Product p = find(sku);
    if (p == null) return null;
    int difference = counted - p.units;
    change(p, difference);
    while (p.free(time) < 0) p.reservations.remove(p.reservations.size() - 1);
    return difference;
  }

  List<String> history(String sku) {
    Product p = find(sku);
    if (p == null) return List.of();
    return p.history.entrySet().stream().map(e -> e.getKey() + ":" + e.getValue()).toList();
  }
}
