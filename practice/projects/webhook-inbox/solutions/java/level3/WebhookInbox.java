import java.io.IOException;
import java.net.URI;
import java.net.http.*;
import java.net.http.HttpResponse.BodyHandlers;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

class WebhookInbox {
  private static final long MAX_AGE_SECONDS = 300;
  private final String base;
  private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
  private final byte[] secret;
  private final Map<String, String> statuses = new HashMap<>();
  private final Map<String, Integer> fees = new HashMap<>();
  private final Set<String> accepted = new HashSet<>();
  private final Map<String, Long> lastSeq = new HashMap<>();

  WebhookInbox(String baseUrl, String secret) {
    base = baseUrl;
    this.secret = secret.getBytes(StandardCharsets.UTF_8);
  }

  int receive(String signature, String body, long now) throws GeneralSecurityException, InterruptedException {
    if (!isSigned(signature, body, now)) return 401;
    Map<String, Object> event;
    try {
      event = Json.object(body);
    } catch (IllegalArgumentException e) {
      return 400;
    }
    String id = (String) event.get("id");
    if (accepted.contains(id)) return 200;
    String parcel = (String) event.get("parcel");
    if ("status".equals(event.get("type")) && !applyStatus(parcel, event)) return 503;
    if ("fee".equals(event.get("type"))) fees.merge(parcel, ((Number) event.get("cents")).intValue(), Integer::sum);
    accepted.add(id); // only now: after a 503 the event must count when it comes again
    return 200;
  }

  /** False if events are missing and Parcelo cannot tell us the current state. */
  private boolean applyStatus(String parcel, Map<String, Object> event) throws InterruptedException {
    long known = lastSeq.getOrDefault(parcel, 0L);
    long seq = (Long) event.get("seq");
    if (seq <= known) return true;
    Map<String, Object> latest = seq == known + 1 ? event : fetch(parcel);
    if (latest == null) return false;
    lastSeq.put(parcel, (Long) latest.get("seq"));
    statuses.put(parcel, (String) latest.get("status"));
    return true;
  }

  private Map<String, Object> fetch(String parcel) throws InterruptedException {
    try {
      HttpResponse<String> r = http.send(HttpRequest.newBuilder(URI.create(base + "/parcels/" + parcel)).build(), BodyHandlers.ofString());
      return r.statusCode() == 200 ? Json.object(r.body()) : null;
    } catch (IOException e) {
      return null;
    }
  }

  String status(String parcel) {
    return statuses.get(parcel);
  }

  int owed(String parcel) {
    return fees.getOrDefault(parcel, 0);
  }

  private boolean isSigned(String header, String body, long now) throws GeneralSecurityException {
    if (header == null) return false;
    String time = null;
    List<String> signatures = new ArrayList<>();
    for (String field : header.split(",")) {
      String[] pair = field.split("=", 2);
      if (pair.length < 2) continue;
      if (pair[0].equals("t")) time = pair[1];
      if (pair[0].equals("v1")) signatures.add(pair[1]);
    }
    if (time == null || !time.matches("\\d{1,15}")) return false;
    if (Math.abs(now - Long.parseLong(time)) > MAX_AGE_SECONDS) return false;
    Mac mac = Mac.getInstance("HmacSHA256");
    mac.init(new SecretKeySpec(secret, "HmacSHA256"));
    byte[] wanted = HexFormat.of().formatHex(mac.doFinal((time + "." + body).getBytes(StandardCharsets.UTF_8))).getBytes(StandardCharsets.UTF_8);
    boolean found = false;
    for (String s : signatures) found |= MessageDigest.isEqual(wanted, s.getBytes(StandardCharsets.UTF_8));
    return found;
  }
}
