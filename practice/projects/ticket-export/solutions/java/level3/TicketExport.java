import java.net.URI;
import java.net.URLEncoder;
import java.net.http.*;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse.BodyHandlers;
import java.nio.charset.StandardCharsets;
import java.util.*;

class TicketExport {
  private static final int MAX_REQUESTS = 4;
  private static final long DELAY_MS = 50;
  private final String base;
  private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();

  TicketExport(String baseUrl) {
    base = baseUrl;
  }

  List<String> tickets() throws Exception {
    // A later page has the newer version, so it may simply replace the earlier one.
    Map<Long, Object> statuses = new TreeMap<>();
    String cursor = null;
    while (true) {
      Map<String, Object> page = page(cursor);
      if (page == null) return null;
      for (Map<String, Object> t : ticketsOf(page)) statuses.put((Long) t.get("id"), t.get("status"));
      if (!(Boolean) page.get("more")) break;
      cursor = (String) page.get("cursor");
    }
    return statuses.entrySet().stream().map(e -> e.getKey() + ":" + e.getValue()).toList();
  }

  int sync() throws Exception {
    HttpResponse<String> start = send(get("/archive/checkpoint"));
    if (start.statusCode() != 200) return 0;
    String saved = (String) Json.object(start.body()).get("cursor");
    String cursor = saved;
    int count = 0;
    while (true) {
      Map<String, Object> page = page(cursor);
      if (page == null) return count;
      cursor = (String) page.get("cursor");
      List<Map<String, Object>> tickets = ticketsOf(page);
      if (!tickets.isEmpty()) {
        if (!save(saved, cursor, tickets)) return count;
        saved = cursor;
        count += tickets.size();
      }
      if (!(Boolean) page.get("more")) return count;
    }
  }

  /** True if the batch is in the archive, even if we only learn that from a conflict. */
  private boolean save(String after, String cursor, List<Map<String, Object>> tickets) throws Exception {
    Map<String, Object> batch = new HashMap<>(); // Map.of refuses the null of an empty archive
    batch.put("after", after);
    batch.put("cursor", cursor);
    batch.put("tickets", tickets);
    HttpRequest request = HttpRequest.newBuilder(URI.create(base + "/archive/batches"))
        .header("Content-Type", "application/json")
        .POST(BodyPublishers.ofString(Json.write(batch)))
        .build();
    int status = send(request).statusCode();
    if (status != 409) return status == 201;
    HttpResponse<String> now = send(get("/archive/checkpoint"));
    return now.statusCode() == 200 && cursor.equals(Json.object(now.body()).get("cursor"));
  }

  /** The page after this cursor, or null if it cannot be had. */
  private Map<String, Object> page(String cursor) throws Exception {
    String query = cursor == null ? "" : "?cursor=" + URLEncoder.encode(cursor, StandardCharsets.UTF_8);
    HttpResponse<String> r = send(get("/tickets" + query));
    return r.statusCode() == 200 ? Json.object(r.body()) : null;
  }

  @SuppressWarnings("unchecked")
  private static List<Map<String, Object>> ticketsOf(Map<String, Object> page) {
    return (List<Map<String, Object>>) page.get("tickets");
  }

  private HttpRequest get(String path) {
    return HttpRequest.newBuilder(URI.create(base + path)).build();
  }

  /** Send with retries, and return the last answer. */
  private HttpResponse<String> send(HttpRequest request) throws Exception {
    for (int sent = 1; ; sent++) {
      HttpResponse<String> r = http.send(request, BodyHandlers.ofString());
      boolean busy = r.statusCode() == 429;
      if (sent == MAX_REQUESTS || !busy && r.statusCode() < 500) return r;
      Thread.sleep(busy ? 1000 * r.headers().firstValueAsLong("Retry-After").orElse(1) : DELAY_MS);
    }
  }
}
