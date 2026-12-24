import java.net.URI;
import java.net.http.*;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.*;

class Importer {
  private static final int BATCH = 3;
  private final String base;
  private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
  private String token;

  Importer(String baseUrl) {
    base = baseUrl;
  }

  int importAll(List<String> emails) throws Exception {
    int created = 0;
    for (int i = 0; i < emails.size(); i += BATCH) created += send(emails.subList(i, Math.min(i + BATCH, emails.size())));
    return created;
  }

  private int send(List<String> batch) throws Exception {
    if (token == null) login();
    HttpResponse<String> r = post("/contacts", Map.of("emails", batch));
    if (r.statusCode() != 200) throw new IllegalStateException("HTTP " + r.statusCode());
    return ((Number) Json.object(r.body()).get("created")).intValue();
  }

  private void login() throws Exception {
    token = (String) Json.object(post("/token", Map.of("client", "importer")).body()).get("token");
  }

  private HttpResponse<String> post(String path, Map<String, Object> body) throws Exception {
    HttpRequest request = HttpRequest.newBuilder(URI.create(base + path))
        .header("Content-Type", "application/json")
        .header("Authorization", "Bearer " + token)
        .POST(BodyPublishers.ofString(Json.write(body)))
        .build();
    return http.send(request, BodyHandlers.ofString());
  }
}
