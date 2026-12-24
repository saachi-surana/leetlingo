import java.util.*;
import java.util.function.ToIntFunction;

class Stockroom {
  private static class Product {
    final String sku;
    final String category;
    int units;
    int shipped;

    Product(String sku, String category) {
      this.sku = sku;
      this.category = category;
    }
  }

  private final Map<String, Product> products = new HashMap<>();

  boolean addProduct(String sku, String category) {
    return products.putIfAbsent(sku, new Product(sku, category)) == null;
  }

  Integer receive(String sku, int units) {
    Product p = find(sku);
    return p == null ? null : change(p, units);
  }

  Integer ship(String sku, int units) {
    Product p = find(sku);
    if (p == null || p.units < units) return null;
    p.shipped += units;
    return change(p, -units);
  }

  Integer count(String sku) {
    Product p = find(sku);
    return p == null ? null : p.units;
  }

  private Product find(String sku) {
    return products.get(sku);
  }

  private int change(Product p, int units) {
    p.units += units;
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
}
