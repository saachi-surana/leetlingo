import java.util.*;

class Stockroom {
  private static class Product {
    final String sku;
    final String category;
    int units;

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
}
