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
    HttpResponse<String> r = post("/payments", Map.of("order", order, "cents", cents), UUID.randomUUID().toString());
    if (r == null) return null;
    if (r.statusCode() == 402) return "refused";
    return (String) Json.object(r.body()).get("id");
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
        if (r.statusCode() < 500) return r;
      } catch (IOException e) {
        // The answer was lost. The key makes it safe to ask again.
      }
    }
    return null;
  }
}
