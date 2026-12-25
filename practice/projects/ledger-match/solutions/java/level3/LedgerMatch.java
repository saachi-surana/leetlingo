import java.math.BigDecimal;
import java.net.URI;
import java.net.http.*;
import java.net.http.HttpResponse.BodyHandlers;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

class LedgerMatch {
  private static final Map<String, Integer> DECIMALS = Map.of("EUR", 2, "USD", 2, "JPY", 0, "KWD", 3);
  private static final Duration WINDOW = Duration.ofHours(2);

  record Entry(String order, long units, String currency, Instant at) {}

  record Row(String payment, String order, long units, String currency, Instant settled) {
    boolean belongsTo(Entry e) {
      Duration after = Duration.between(e.at(), settled);
      return order.equals(e.order()) && !after.isNegative() && after.compareTo(WINDOW) <= 0;
    }
  }

  private final String base;
  private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();

  LedgerMatch(String baseUrl) {
    base = baseUrl;
  }

  List<String> differences(String day) throws Exception {
    LocalDate date = LocalDate.parse(day);
    List<Entry> today = ledger(day);
    List<Entry> known = new ArrayList<>(today);
    known.addAll(ledger(date.minusDays(1).toString()));
    List<Row> settled = report(day);
    List<Row> rows = new ArrayList<>(settled);
    rows.addAll(report(date.plusDays(1).toString()));

    Set<String> lines = new HashSet<>(); // a set, because several rows of an order can be extra
    for (Entry e : today) {
      Map<String, Row> parts = new LinkedHashMap<>();
      for (Row r : rows) if (r.belongsTo(e)) parts.put(r.payment(), r);
      if (parts.isEmpty()) lines.add("missing " + e.order());
      else compare(e, parts.values(), lines);
    }
    for (Row r : settled) {
      if (known.stream().noneMatch(r::belongsTo)) lines.add("extra " + r.order());
    }
    return lines.stream().sorted().toList();
  }

  private static void compare(Entry e, Collection<Row> parts, Set<String> lines) {
    Optional<String> other = parts.stream().map(Row::currency).filter(c -> !c.equals(e.currency())).findFirst();
    long sum = parts.stream().mapToLong(Row::units).sum();
    if (other.isPresent()) lines.add("currency " + e.order() + " " + e.currency() + " " + other.get());
    else if (e.units() != sum) lines.add("amount " + e.order() + " " + e.units() + " " + sum);
  }

  @SuppressWarnings("unchecked")
  private List<Entry> ledger(String day) throws Exception {
    List<Entry> entries = new ArrayList<>();
    for (Map<String, Object> e : (List<Map<String, Object>>) Json.object(get("/ledger?day=" + day)).get("entries")) {
      entries.add(new Entry((String) e.get("order"), (Long) e.get("cents"), (String) e.get("currency"), Instant.parse((String) e.get("at"))));
    }
    return entries;
  }

  private List<Row> report(String day) throws Exception {
    return get("/report?day=" + day).lines().skip(1).map(line -> line.split(","))
        .map(f -> new Row(f[0], f[1], units(f[2], f[3]), f[3], Instant.parse(f[4])))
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
