import java.net.URI;
import java.net.URLEncoder;
import java.net.http.*;
import java.net.http.HttpResponse.BodyHandlers;
import java.nio.charset.StandardCharsets;
import java.util.*;

class TicketExport {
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
      for (Map<String, Object> t : ticketsOf(page)) statuses.put((Long) t.get("id"), t.get("status"));
      if (!(Boolean) page.get("more")) break;
      cursor = (String) page.get("cursor");
    }
    return statuses.entrySet().stream().map(e -> e.getKey() + ":" + e.getValue()).toList();
  }

  private Map<String, Object> page(String cursor) throws Exception {
    String query = cursor == null ? "" : "?cursor=" + URLEncoder.encode(cursor, StandardCharsets.UTF_8);
    HttpRequest request = HttpRequest.newBuilder(URI.create(base + "/tickets" + query)).build();
    return Json.object(http.send(request, BodyHandlers.ofString()).body());
  }

  @SuppressWarnings("unchecked")
  private static List<Map<String, Object>> ticketsOf(Map<String, Object> page) {
    return (List<Map<String, Object>>) page.get("tickets");
  }
}
