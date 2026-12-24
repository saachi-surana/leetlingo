import java.net.URI;
import java.net.URLEncoder;
import java.net.http.*;
import java.net.http.HttpResponse.BodyHandlers;
import java.nio.charset.StandardCharsets;
import java.util.*;

class PartsSync {
  private static final int MAX_REQUESTS = 3;

  private static class Failed extends Exception {
    final int status;

    Failed(int status) {
      super("status " + status);
      this.status = status;
    }
  }

  private static class Copy {
    Map<String, Map<String, Object>> parts = new TreeMap<>();
    final Map<String, String> notes = new TreeMap<>(); // only for these parts
    String token = null;
  }

  private final String base;
  private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
  private final Copy copy = new Copy();

  PartsSync(String baseUrl) {
    base = baseUrl;
  }

  Integer importAll() throws Exception {
    try {
      return importInto(copy);
    } catch (Failed e) {
      return null;
    }
  }

  Integer sync() throws Exception {
    try {
      return sync(copy);
    } catch (Failed e) {
      return null;
    }
  }

  List<String> preview() throws Exception {
    // The parts themselves are never modified, only replaced, so a shallow copy is enough.
    Copy end = new Copy();
    end.parts.putAll(copy.parts);
    end.token = copy.token;
    try {
      sync(end);
    } catch (Failed e) {
      return null;
    }
    Set<String> skus = new TreeSet<>(copy.parts.keySet());
    skus.addAll(end.parts.keySet());
    List<String> result = new ArrayList<>();
    for (String sku : skus) {
      if (!copy.parts.containsKey(sku)) result.add("add " + sku);
      else if (!end.parts.containsKey(sku)) result.add("remove " + sku);
      else if (!copy.parts.get(sku).equals(end.parts.get(sku))) result.add("change " + sku);
    }
    return result;
  }

  List<String> parts() {
    return copy.parts.values().stream().map(p -> p.get("sku") + ":" + p.get("name") + ":" + p.get("price")).toList();
  }

  boolean note(String sku, String text) {
    if (!copy.parts.containsKey(sku)) return false;
    copy.notes.put(sku, text);
    return true;
  }

  List<String> notes() {
    return copy.notes.entrySet().stream().map(e -> e.getKey() + ":" + e.getValue()).toList();
  }

  /** Changes the copy only after the last page has arrived. */
  private int importInto(Copy target) throws Exception {
    Map<String, Map<String, Object>> parts = new TreeMap<>();
    Map<String, Object> page = get("/parts");
    String first = (String) page.get("token"); // later tokens would skip changes to pages we have already read
    while (true) {
      for (Map<String, Object> p : list(page, "parts")) parts.put((String) p.get("sku"), p);
      if (page.get("next") == null) break;
      page = get("/parts?cursor=" + encode(page.get("next")));
    }
    target.parts = parts;
    target.token = first;
    target.notes.keySet().retainAll(parts.keySet());
    return parts.size();
  }

  @SuppressWarnings("unchecked")
  private int sync(Copy target) throws Exception {
    if (target.token == null) return importInto(target);
    int count = 0;
    while (true) {
      Map<String, Object> page;
      try {
        page = get("/changes?since=" + encode(target.token));
      } catch (Failed e) {
        if (e.status == 410) return importInto(target);
        throw e;
      }
      List<Map<String, Object>> changes = list(page, "changes");
      for (Map<String, Object> change : changes) {
        if (change.get("type").equals("delete")) {
          target.parts.remove((String) change.get("sku"));
          target.notes.remove((String) change.get("sku"));
        } else {
          Map<String, Object> part = (Map<String, Object>) change.get("part");
          target.parts.put((String) part.get("sku"), part);
        }
      }
      target.token = (String) page.get("token");
      count += changes.size();
      if (!(Boolean) page.get("more")) return count;
    }
  }

  private Map<String, Object> get(String path) throws Exception {
    HttpRequest request = HttpRequest.newBuilder(URI.create(base + path)).build();
    for (int sent = 1; ; sent++) {
      HttpResponse<String> r = http.send(request, BodyHandlers.ofString());
      if (r.statusCode() == 200) return Json.object(r.body());
      if (r.statusCode() != 429 || sent == MAX_REQUESTS) throw new Failed(r.statusCode());
      Thread.sleep(1000 * r.headers().firstValueAsLong("Retry-After").orElse(1));
    }
  }

  private static String encode(Object text) {
    return URLEncoder.encode((String) text, StandardCharsets.UTF_8);
  }

  @SuppressWarnings("unchecked")
  private static List<Map<String, Object>> list(Map<String, Object> page, String name) {
    return (List<Map<String, Object>>) page.get(name);
  }
}
