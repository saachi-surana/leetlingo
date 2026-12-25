import java.util.*;

class Catalog {
  private final ApiClient api;
  private static final int REST = 2; // uses to serve from memory after a 5xx

  private static class Known {
    final Map<String, Object> item;
    final String etag;
    boolean stale;
    int restLeft;

    Known(Map<String, Object> item, String etag) {
      this.item = item;
      this.etag = etag;
    }
  }

  private final Map<String, Known> known = new HashMap<>();
  private int downloads;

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

  int downloads() {
    return downloads;
  }

  List<String> stale() {
    return known.keySet().stream().filter(sku -> known.get(sku).stale).sorted().toList();
  }

  /** The item, or null if it does not exist. */
  private Map<String, Object> item(String sku) {
    Known old = known.get(sku);
    if (old != null && old.restLeft > 0) {
      old.restLeft--;
      return old.item;
    }
    ApiClient.Reply reply = api.get("/items/" + sku, old == null ? Map.of() : Map.of("If-None-Match", old.etag));
    switch (reply.status()) {
      case 200:
        downloads++;
        known.put(sku, new Known(reply.body(), reply.etag()));
        return reply.body();
      case 304:
        old.stale = false;
        return old.item;
      case 404:
        known.remove(sku);
        return null;
      default:
        if (reply.status() >= 500 && old != null) {
          old.stale = true;
          old.restLeft = REST;
          return old.item;
        }
        throw new IllegalStateException("HTTP " + reply.status() + " for " + sku);
    }
  }
}
