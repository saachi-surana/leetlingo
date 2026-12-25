import java.net.URI;
import java.net.URLEncoder;
import java.net.http.*;
import java.net.http.HttpResponse.BodyHandlers;
import java.nio.charset.StandardCharsets;
import java.util.*;

class PartsSync {
  private final String base;
  private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
  private Map<String, Map<String, Object>> copy = new TreeMap<>();
  private String token = null;
  private final Map<String, String> notes = new TreeMap<>(); // only for parts in the copy

  PartsSync(String baseUrl) {
    base = baseUrl;
  }

  int importAll() throws Exception {
    Map<String, Map<String, Object>> parts = new TreeMap<>();
    Map<String, Object> page = get("/parts");
    String first = (String) page.get("token"); // later tokens would skip changes to pages we have already read
    while (true) {
      for (Map<String, Object> p : list(page, "parts")) parts.put((String) p.get("sku"), p);
      if (page.get("next") == null) break;
      page = get("/parts?cursor=" + encode(page.get("next")));
    }
    copy = parts;
    token = first;
    notes.keySet().retainAll(parts.keySet());
    return parts.size();
  }

  @SuppressWarnings("unchecked")
  int sync() throws Exception {
    if (token == null) return importAll();
    int count = 0;
    while (true) {
      Map<String, Object> page = get("/changes?since=" + encode(token));
      if (page == null) return importAll();
      List<Map<String, Object>> changes = list(page, "changes");
      for (Map<String, Object> change : changes) {
        if (change.get("type").equals("delete")) {
          copy.remove((String) change.get("sku"));
          notes.remove((String) change.get("sku"));
        } else {
          Map<String, Object> part = (Map<String, Object>) change.get("part");
          copy.put((String) part.get("sku"), part);
        }
      }
      token = (String) page.get("token");
      count += changes.size();
      if (!(Boolean) page.get("more")) return count;
    }
  }

  List<String> parts() {
    return copy.values().stream().map(p -> p.get("sku") + ":" + p.get("name") + ":" + p.get("price")).toList();
  }

  boolean note(String sku, String text) {
    if (!copy.containsKey(sku)) return false;
    notes.put(sku, text);
    return true;
  }

  List<String> notes() {
    return notes.entrySet().stream().map(e -> e.getKey() + ":" + e.getValue()).toList();
  }

  /** The answer, or null if the token has expired. */
  private Map<String, Object> get(String path) throws Exception {
    HttpRequest request = HttpRequest.newBuilder(URI.create(base + path)).build();
    HttpResponse<String> r = http.send(request, BodyHandlers.ofString());
    return r.statusCode() == 410 ? null : Json.object(r.body());
  }

  private static String encode(Object text) {
    return URLEncoder.encode((String) text, StandardCharsets.UTF_8);
  }

  @SuppressWarnings("unchecked")
  private static List<Map<String, Object>> list(Map<String, Object> page, String name) {
    return (List<Map<String, Object>>) page.get(name);
  }
}
