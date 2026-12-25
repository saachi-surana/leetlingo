import java.math.BigDecimal;
import java.net.URI;
import java.net.http.*;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.*;

class LedgerMatch {
  private static final Map<String, Integer> DECIMALS = Map.of("EUR", 2, "USD", 2, "JPY", 0, "KWD", 3);

  record Entry(String order, long units, String currency) {}

  record Row(String order, long units, String currency) {}

  private final String base;
  private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();

  LedgerMatch(String baseUrl) {
    base = baseUrl;
  }

  List<String> differences(String day) throws Exception {
    Map<String, Row> report = new HashMap<>();
    for (Row r : report(day)) report.put(r.order(), r);
    List<String> lines = new ArrayList<>();
    for (Entry e : ledger(day)) {
      Row r = report.remove(e.order());
      if (r == null) lines.add("missing " + e.order());
      else compare(e, r, lines);
    }
    for (String order : report.keySet()) lines.add("extra " + order);
    Collections.sort(lines);
    return lines;
  }

  private static void compare(Entry e, Row r, List<String> lines) {
    if (!e.currency().equals(r.currency())) lines.add("currency " + e.order() + " " + e.currency() + " " + r.currency());
    else if (e.units() != r.units()) lines.add("amount " + e.order() + " " + e.units() + " " + r.units());
  }

  @SuppressWarnings("unchecked")
  private List<Entry> ledger(String day) throws Exception {
    List<Entry> entries = new ArrayList<>();
    for (Map<String, Object> e : (List<Map<String, Object>>) Json.object(get("/ledger?day=" + day)).get("entries")) {
      entries.add(new Entry((String) e.get("order"), (Long) e.get("cents"), (String) e.get("currency")));
    }
    return entries;
  }

  private List<Row> report(String day) throws Exception {
    return get("/report?day=" + day).lines().skip(1).map(line -> line.split(","))
        .map(f -> new Row(f[1], units(f[2], f[3]), f[3]))
        .toList();
  }

  /** "19.99" EUR is 1999. */
  private static long units(String amount, String currency) {
    return new BigDecimal(amount).movePointRight(DECIMALS.get(currency)).longValueExact();
  }

  private String get(String path) throws Exception {
    HttpResponse<String> r = http.send(HttpRequest.newBuilder(URI.create(base + path)).build(), BodyHandlers.ofString());
    if (r.statusCode() != 200) throw new IllegalStateException("HTTP " + r.statusCode() + " from " + path);
    return r.body();
  }
}
