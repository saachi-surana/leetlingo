import java.net.URI;
import java.net.http.*;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.*;

class RefundDesk {
  private final String base;
  private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();

  RefundDesk(String baseUrl) {
    base = baseUrl;
  }

  String refund(String reference, String paymentId, int cents) throws Exception {
    if (cents <= 0) return "invalid";
    HttpResponse<String> found = get("/payments/" + paymentId);
    if (found.statusCode() == 404) return "unknown";
    Map<String, Object> payment = Json.object(found.body());
    long left = cents(payment);
    for (Map<String, Object> r : list(payment, "refunds")) left -= cents(r);
    if (cents > left) return "too much";
    int status = post("/payments/" + paymentId + "/refunds", Map.of("reference", reference, "cents", cents)).statusCode();
    if (status != 201) throw new IllegalStateException("HTTP " + status);
    return "refunded";
  }

  private static long cents(Map<String, Object> o) {
    return (Long) o.get("cents");
  }

  @SuppressWarnings("unchecked")
  private static List<Map<String, Object>> list(Map<String, Object> o, String name) {
    return (List<Map<String, Object>>) o.get(name);
  }

  private HttpResponse<String> get(String path) throws Exception {
    return http.send(HttpRequest.newBuilder(URI.create(base + path)).build(), BodyHandlers.ofString());
  }

  private HttpResponse<String> post(String path, Map<String, Object> body) throws Exception {
    HttpRequest request = HttpRequest.newBuilder(URI.create(base + path))
        .header("Content-Type", "application/json")
        .POST(BodyPublishers.ofString(Json.write(body)))
        .build();
    return http.send(request, BodyHandlers.ofString());
  }
}
