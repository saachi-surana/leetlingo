import java.net.URI;
import java.net.URLEncoder;
import java.net.http.*;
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
