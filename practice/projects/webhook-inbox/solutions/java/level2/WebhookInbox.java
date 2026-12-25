import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

class WebhookInbox {
  private static final long MAX_AGE_SECONDS = 300;
  private final byte[] secret;
  private final Map<String, String> statuses = new HashMap<>();
  private final Map<String, Integer> fees = new HashMap<>();
  private final Set<String> accepted = new HashSet<>();

  WebhookInbox(String baseUrl, String secret) {
    this.secret = secret.getBytes(StandardCharsets.UTF_8);
  }

  int receive(String signature, String body, long now) throws GeneralSecurityException {
    if (!isSigned(signature, body, now)) return 401;
    Map<String, Object> event;
    try {
      event = Json.object(body);
    } catch (IllegalArgumentException e) {
      return 400;
    }
    if (!accepted.add((String) event.get("id"))) return 200;
    String parcel = (String) event.get("parcel");
    if ("status".equals(event.get("type"))) statuses.put(parcel, (String) event.get("status"));
    if ("fee".equals(event.get("type"))) fees.merge(parcel, ((Number) event.get("cents")).intValue(), Integer::sum);
    return 200;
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
