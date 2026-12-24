import java.io.IOException;
import java.net.URI;
import java.net.http.*;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.*;

class PaymentsClient {
  private final String base;
  private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();

  PaymentsClient(String baseUrl) {
    base = baseUrl;
  }

  String pay(String order, int cents) throws Exception {
    HttpResponse<String> r = post("/payments", Map.of("order", order, "cents", cents));
    if (r.statusCode() == 402) return "refused";
    return (String) Json.object(r.body()).get("id");
  }

  private HttpResponse<String> post(String path, Map<String, Object> body) throws Exception {
    HttpRequest request = HttpRequest.newBuilder(URI.create(base + path))
        .header("Content-Type", "application/json")
        .POST(BodyPublishers.ofString(Json.write(body)))
        .build();
    return http.send(request, BodyHandlers.ofString());
  }
}
