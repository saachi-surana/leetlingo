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

  PartsSync(String baseUrl) {
    base = baseUrl;
  }

  int importAll() throws Exception {
    Map<String, Map<String, Object>> parts = new TreeMap<>();
    Map<String, Object> page = get("/parts");
    while (true) {
      for (Map<String, Object> p : list(page, "parts")) parts.put((String) p.get("sku"), p);
      if (page.get("next") == null) break;
      page = get("/parts?cursor=" + encode(page.get("next")));
    }
    copy = parts;
    return parts.size();
  }

  List<String> parts() {
    return copy.values().stream().map(p -> p.get("sku") + ":" + p.get("name") + ":" + p.get("price")).toList();
  }

  private Map<String, Object> get(String path) throws Exception {
    HttpRequest request = HttpRequest.newBuilder(URI.create(base + path)).build();
    return Json.object(http.send(request, BodyHandlers.ofString()).body());
  }

  private static String encode(Object text) {
    return URLEncoder.encode((String) text, StandardCharsets.UTF_8);
  }

  @SuppressWarnings("unchecked")
  private static List<Map<String, Object>> list(Map<String, Object> page, String name) {
    return (List<Map<String, Object>>) page.get(name);
  }
}
