import java.net.URI;
import java.net.URLEncoder;
import java.net.http.*;
import java.net.http.HttpResponse.BodyHandlers;
import java.nio.charset.StandardCharsets;
import java.util.*;

class OrdersClient {
  private final String base;
  private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();

  OrdersClient(String baseUrl) {
    base = baseUrl;
  }

  Integer orderTotal(String id) throws Exception {
    Map<String, Object> order = get("/orders/" + encode(id));
    return order == null ? null : total(order);
  }

  int customerTotal(String customer) throws Exception {
    return orders(customer).stream().mapToInt(OrdersClient::total).sum();
  }

  List<String> largestOrders(String customer, int n) throws Exception {
    return orders(customer).stream()
        .sorted(Comparator.comparingInt((Map<String, Object> o) -> -total(o)).thenComparing(o -> (String) o.get("id")))
        .limit(n)
        .map(o -> (String) o.get("id"))
        .toList();
  }

  /** Every order of a customer that is not cancelled, from all pages. */
  private List<Map<String, Object>> orders(String customer) throws Exception {
    List<Map<String, Object>> all = new ArrayList<>();
    String cursor = null;
    do {
      Map<String, Object> page = get("/orders?customer=" + encode(customer) + (cursor == null ? "" : "&cursor=" + encode(cursor)));
      for (Map<String, Object> o : list(page.get("orders"))) if (!"cancelled".equals(o.get("status"))) all.add(o);
      cursor = (String) page.get("nextCursor");
    } while (cursor != null);
    return all;
  }

  private static int total(Map<String, Object> order) {
    int total = 0;
    for (Map<String, Object> line : list(order.get("lines"))) {
      total += number(line.get("quantity")) * number(line.get("unitCents")) - number(line.get("discountCents"));
    }
    return total;
  }

  private static int number(Object v) {
    return v == null ? 0 : ((Number) v).intValue();
  }

  @SuppressWarnings("unchecked")
  private static List<Map<String, Object>> list(Object v) {
    return (List<Map<String, Object>>) v;
  }

  /** The parsed body, or null for 404. */
  private Map<String, Object> get(String path) throws Exception {
    HttpResponse<String> r = http.send(HttpRequest.newBuilder(URI.create(base + path)).build(), BodyHandlers.ofString());
    if (r.statusCode() == 404) return null;
    if (r.statusCode() != 200) throw new IllegalStateException("HTTP " + r.statusCode() + " for " + path);
    return Json.object(r.body());
  }

  private static String encode(String s) {
    // URLEncoder writes spaces as +, which only means a space in a query.
    return URLEncoder.encode(s, StandardCharsets.UTF_8).replace("+", "%20");
  }
}
