import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/** Lunch orders of offices. */
class Catering {
  /** A dish as the kitchen has to prepare it. */
  record Meal(String dish, List<String> wishes) {
    String label() {
      if (wishes.isEmpty()) return dish;
      return dish + " (" + String.join(", ", wishes.stream().sorted().toList()) + ")";
    }
  }

  private static class Line {
    final Meal meal;
    final int unitCents;
    int quantity;

    Line(Meal meal, int unitCents, int quantity) {
      this.meal = meal;
      this.unitCents = unitCents;
      this.quantity = quantity;
    }

    long cents() {
      return (long) quantity * unitCents;
    }
  }

  private static class Order {
    final String company;
    final List<Line> lines = new ArrayList<>();
    int percentOff;

    Order(String company) {
      this.company = company;
    }
  }

  private final Map<String, Order> orders = new TreeMap<>();

  boolean open(String id, String company) {
    return orders.putIfAbsent(id, new Order(company)) == null;
  }

  boolean add(String id, int quantity, String dish, List<String> wishes, String price) {
    Order order = orders.get(id);
    if (order == null || quantity < 1) return false;
    Meal meal = new Meal(dish, wishes);
    int unitCents = toCents(price);
    for (Line line : order.lines) {
      if (line.meal.equals(meal) && line.unitCents == unitCents) {
        line.quantity += quantity;
        return true;
      }
    }
    order.lines.add(new Line(meal, unitCents, quantity));
    return true;
  }

  boolean changeQuantity(String id, String dish, int quantity) {
    Order order = orders.get(id);
    if (order == null) return false;
    if (quantity == 0) return order.lines.removeIf(line -> line.meal.dish().equals(dish));
    boolean found = false;
    for (Line line : order.lines) {
      if (line.meal.dish().equals(dish)) {
        line.quantity = quantity;
        found = true;
      }
    }
    return found;
  }

  boolean repeat(String oldId, String newId) {
    Order old = orders.get(oldId);
    if (old == null || orders.containsKey(newId)) return false;
    Order order = new Order(old.company);
    for (Line line : old.lines) order.lines.add(new Line(line.meal, line.unitCents, line.quantity));
    order.percentOff = old.percentOff;
    orders.put(newId, order);
    return true;
  }

  boolean discount(String id, int percent) {
    Order order = orders.get(id);
    if (order == null) return false;
    order.percentOff = percent;
    return true;
  }

  Integer total(String id) {
    Order order = orders.get(id);
    if (order == null) return null;
    long sum = order.lines.stream().mapToLong(Line::cents).sum();
    return (int) ((sum * (100 - order.percentOff) + 50) / 100);
  }

  List<String> invoice(String id) {
    Order order = orders.get(id);
    if (order == null) return List.of();
    return order.lines.stream().map(line -> line.quantity + " " + line.meal.label() + " " + toText(line.cents())).toList();
  }

  /** What to cook, over all orders. */
  List<String> kitchenList() {
    Map<Meal, Integer> quantities = new LinkedHashMap<>();
    for (Order order : orders.values()) {
      for (Line line : order.lines) quantities.merge(line.meal, line.quantity, Integer::sum);
    }
    return quantities.keySet().stream()
        .sorted(Comparator.comparing(Meal::label))
        .map(meal -> quantities.get(meal) + " " + meal.label())
        .toList();
  }

  private static int toCents(String price) {
    return (int) Math.round(Double.parseDouble(price) * 100);
  }

  private static String toText(long cents) {
    return String.format("%d.%02d", cents / 100, cents % 100);
  }
}
