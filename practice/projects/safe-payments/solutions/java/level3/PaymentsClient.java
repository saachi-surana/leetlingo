import java.io.IOException;
import java.net.URI;
import java.net.http.*;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.*;

class PaymentsClient {
  private static final int MAX_REQUESTS = 3;
  private static final long DELAY_MS = 20;
  private final String base;
  private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();

  PaymentsClient(String baseUrl) {
    base = baseUrl;
  }

  String pay(String order, int cents) throws Exception {
    // The same order gives the same key, even after a restart.
    HttpResponse<String> r = post("/payments", Map.of("order", order, "cents", cents), key("pay", order));
    if (r == null) return null;
    if (r.statusCode() == 409) return "mismatch";
    if (r.statusCode() == 402) return "refused";
    return (String) Json.object(r.body()).get("id");
  }

  boolean refund(String paymentId) throws Exception {
    HttpResponse<String> r = post("/payments/" + paymentId + "/refund", Map.of(), key("refund", paymentId));
    return r != null && r.statusCode() == 200;
  }

  /** Header values must be plain text, so hash whatever the name contains. */
  private static String key(String action, String name) {
    return action + "-" + UUID.nameUUIDFromBytes(name.getBytes(java.nio.charset.StandardCharsets.UTF_8));
  }

  /** Send with retries. Null when every request failed. */
  private HttpResponse<String> post(String path, Map<String, Object> body, String key) throws InterruptedException {
    HttpRequest request = HttpRequest.newBuilder(URI.create(base + path))
        .header("Content-Type", "application/json")
        .header("Idempotency-Key", key)
        .POST(BodyPublishers.ofString(Json.write(body)))
        .build();
    for (int sent = 1; sent <= MAX_REQUESTS; sent++) {
      if (sent > 1) Thread.sleep(DELAY_MS);
      try {
        HttpResponse<String> r = http.send(request, BodyHandlers.ofString());
        if (r.statusCode() < 500 && r.statusCode() != 425) return r;
      } catch (IOException e) {
        // The answer was lost. The key makes it safe to ask again.
      }
    }
    return null;
  }
}
