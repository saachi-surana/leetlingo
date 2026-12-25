import java.util.*;

class Catalog {
  private final ApiClient api;

  Catalog(String baseUrl) {
    api = new ApiClient(baseUrl);
  }

  Integer price(String sku) {
    Map<String, Object> item = item(sku);
    int cents = item == null ? -1 : PriceRules.cents(item);
    return cents < 0 ? null : cents;
  }

  Integer basket(List<String> skus) {
    Map<String, Integer> prices = new HashMap<>();
    int total = 0;
    for (String sku : skus) {
      if (!prices.containsKey(sku)) prices.put(sku, price(sku));
      if (prices.get(sku) == null) return null;
      total += prices.get(sku);
    }
    return total;
  }

  /** The item, or null if it does not exist. */
  private Map<String, Object> item(String sku) {
    ApiClient.Reply reply = api.get("/items/" + sku, Map.of());
    switch (reply.status()) {
      case 200:
        return reply.body();
      case 404:
        return null;
      default:
        throw new IllegalStateException("HTTP " + reply.status() + " for " + sku);
    }
  }
}
