import java.net.URI;
import java.net.http.*;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.*;

class Importer {
  private final String base;
  private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
  private String token;
  private final Set<String> seen = new HashSet<>();
  private final List<String> rejected = new ArrayList<>();
  private List<String> left = new ArrayList<>();
  private int batchSize = 3;

  Importer(String baseUrl) {
    base = baseUrl;
  }

  int importAll(List<String> emails) throws Exception {
    emails.stream().map(String::toLowerCase).filter(seen::add).forEach(left::add);
    return resume();
  }

  List<String> rejected() {
    return rejected;
  }

  List<String> left() {
    return left;
  }

  int resume() throws Exception {
    int created = 0;
    while (!left.isEmpty()) {
      int size = Math.min(batchSize, left.size());
      HttpResponse<String> r = post(left.subList(0, size));
      if (r.statusCode() == 413 && size > 1) {
        batchSize = Math.max(1, size / 2);
        continue;
      }
      if (r.statusCode() >= 500) break;
      created += read(r, left.subList(0, size));
      left = new ArrayList<>(left.subList(size, left.size()));
    }
    return created;
  }

  /** Send one batch, logging in first or again as needed. */
  private HttpResponse<String> post(List<String> batch) throws Exception {
    if (token == null) login();
    HttpResponse<String> r = post("/contacts", Map.of("emails", batch));
    if (r.statusCode() != 401) return r;
    login();
    return post("/contacts", Map.of("emails", batch));
  }

  /** Note the rejects of a finished batch and return how many were created. */
  @SuppressWarnings("unchecked")
  private int read(HttpResponse<String> r, List<String> batch) {
    if (r.statusCode() != 200) throw new IllegalStateException("HTTP " + r.statusCode());
    Map<String, Object> body = Json.object(r.body());
    Map<String, Object> reasons = new HashMap<>();
    for (Map<String, Object> row : (List<Map<String, Object>>) body.get("rejected")) reasons.put((String) row.get("email"), row.get("reason"));
    for (String email : batch) if (reasons.containsKey(email)) rejected.add(email + ":" + reasons.get(email));
    return ((Number) body.get("created")).intValue();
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
