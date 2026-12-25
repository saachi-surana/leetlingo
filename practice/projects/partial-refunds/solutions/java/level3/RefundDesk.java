import java.net.URI;
import java.net.http.*;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.*;

class RefundDesk {
  private static final int MAX_REQUESTS = 3;
  private static final long DELAY_MS = 20;
  private final String base;
  private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();

  RefundDesk(String baseUrl) {
    base = baseUrl;
  }

  String refund(String reference, String paymentId, int cents) throws Exception {
    if (cents <= 0) return "invalid";
    HttpResponse<String> found = get("/payments/" + paymentId);
    if (found.statusCode() == 404) return "unknown";
    if (found.statusCode() != 200) return "pending";
    Map<String, Object> payment = Json.object(found.body());
    String result = refundOnce(reference, payment, cents);
    if (!result.equals("refunded")) return result;
    return noteOnce(reference, paymentId, cents) ? "refunded" : "pending";
  }

  private String refundOnce(String reference, Map<String, Object> payment, int cents) throws Exception {
    long left = cents(payment);
    for (Map<String, Object> r : list(payment, "refunds")) {
      // Look for our own refund first: it is part of what is no longer left.
      if (r.get("reference").equals(reference)) return cents(r) == cents ? "refunded" : "mismatch";
      left -= cents(r);
    }
    if (cents > left) return "too much";
    HttpRequest request = post("/payments/" + payment.get("id") + "/refunds", Map.of("reference", reference, "cents", cents));
    return switch (send(request).statusCode()) {
      case 201 -> "refunded";
      case 409 -> "mismatch";
      default -> "pending";
    };
  }

  /** The service would save a repeated note twice, so look before each attempt. */
  private boolean noteOnce(String reference, String paymentId, int cents) throws Exception {
    for (int sent = 0; sent < MAX_REQUESTS; sent++) {
      if (sent > 0) Thread.sleep(DELAY_MS);
      List<Map<String, Object>> notes = notes(paymentId);
      if (notes == null) return false;
      if (notes.stream().anyMatch(n -> n.get("reference").equals(reference))) return true;
      HttpRequest request = post("/notes", Map.of("reference", reference, "payment", paymentId, "cents", cents));
      if (http.send(request, BodyHandlers.ofString()).statusCode() == 201) return true;
    }
    return false;
  }

  /** All notes of a payment, or null if they cannot be read. */
  private List<Map<String, Object>> notes(String paymentId) throws Exception {
    HttpResponse<String> r = get("/notes?payment=" + paymentId);
    return r.statusCode() == 200 ? list(Json.object(r.body()), "notes") : null;
  }

  private static long cents(Map<String, Object> o) {
    return (Long) o.get("cents");
  }

  @SuppressWarnings("unchecked")
  private static List<Map<String, Object>> list(Map<String, Object> o, String name) {
    return (List<Map<String, Object>>) o.get(name);
  }

  private HttpResponse<String> get(String path) throws Exception {
    return send(HttpRequest.newBuilder(URI.create(base + path)).build());
  }

  private HttpRequest post(String path, Map<String, Object> body) {
    return HttpRequest.newBuilder(URI.create(base + path))
        .header("Content-Type", "application/json")
        .POST(BodyPublishers.ofString(Json.write(body)))
        .build();
  }

  /** Send with retries, and return the last answer. Only for requests that are safe to repeat. */
  private HttpResponse<String> send(HttpRequest request) throws Exception {
    for (int sent = 1; ; sent++) {
      HttpResponse<String> r = http.send(request, BodyHandlers.ofString());
      if (r.statusCode() < 500 || sent == MAX_REQUESTS) return r;
      Thread.sleep(DELAY_MS);
    }
  }
}
