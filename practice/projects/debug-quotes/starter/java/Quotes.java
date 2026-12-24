import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Works out what customers of a rental shop pay. Days are numbered from the start of the year. */
class Quotes {
  record Price(int fromDay, int cents) {}

  record Discount(int minPeople, int percent) {}

  /** By product. In each list, the last price is the newest. */
  private final Map<String, List<Price>> prices = new HashMap<>();
  private final List<Discount> discounts = new ArrayList<>();
  /** Quotes that were asked for before. */
  private final Map<String, Integer> remembered = new HashMap<>();
  private int workedOut = 0;

  void setPrice(String product, int fromDay, int cents) {
    List<Price> list = prices.computeIfAbsent(product, p -> new ArrayList<>());
    list.removeIf(price -> price.fromDay() == fromDay);
    list.add(new Price(fromDay, cents));
    // The quotes of this day are no longer right.
    remembered.keySet().removeIf(key -> key.startsWith(product + fromDay));
  }

  void groupDiscount(int minPeople, int percent) {
    discounts.add(new Discount(minPeople, percent));
  }

  Integer quote(String product, int day, int people) {
    String key = product + day + people;
    if (remembered.containsKey(key)) return remembered.get(key);
    Integer result = workOut(product, day, people);
    remembered.put(key, result);
    return result;
  }

  /** The first day with the lowest quote, or null if there is no price on any of these days. */
  Integer cheapestDay(String product, int firstDay, int lastDay, int people) {
    Integer best = null;
    int lowest = Integer.MAX_VALUE;
    for (int day = firstDay; day <= lastDay; day++) {
      Integer cents = quote(product, day, people);
      if (cents != null && cents < lowest) {
        best = day;
        lowest = cents;
      }
    }
    return best;
  }

  /** How often a quote was not remembered. */
  int workedOut() {
    return workedOut;
  }

  List<String> prices(String product) {
    return prices.getOrDefault(product, List.of()).stream()
        .sorted(Comparator.comparingInt(Price::fromDay))
        .map(price -> String.format("from %d: %d.%02d", price.fromDay(), price.cents() / 100, price.cents() % 100))
        .toList();
  }

  private Integer workOut(String product, int day, int people) {
    workedOut++;
    Price price = priceOn(prices.getOrDefault(product, List.of()), day);
    if (price == null) return null;
    long total = (long) price.cents() * people;
    return (int) ((total * (100 - percentFor(people)) + 50) / 100);
  }

  /** The price that is valid on this day, or null. Halves the range, since some products have years of prices. */
  private static Price priceOn(List<Price> list, int day) {
    int low = 0;
    int high = list.size();
    while (low < high) {
      int middle = (low + high) / 2;
      if (list.get(middle).fromDay() <= day) low = middle + 1;
      else high = middle;
    }
    return low == 0 ? null : list.get(low - 1);
  }

  private int percentFor(int people) {
    int best = 0;
    for (Discount discount : discounts) {
      if (people >= discount.minPeople()) best = Math.max(best, discount.percent());
    }
    return best;
  }
}
