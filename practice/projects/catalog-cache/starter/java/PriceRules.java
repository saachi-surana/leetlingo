import java.util.List;
import java.util.Map;

/** Turns catalog items into what a shopper pays. Do not change it. */
class PriceRules {
  private PriceRules() {}

  /**
   * The item's price in cents. "sale" wins over "price" when present.
   * An item with neither is not for sale, and gives -1.
   */
  static int cents(Map<String, Object> item) {
    for (String field : List.of("sale", "price")) {
      if (item.get(field) instanceof Number n) return n.intValue();
    }
    return -1;
  }
}
