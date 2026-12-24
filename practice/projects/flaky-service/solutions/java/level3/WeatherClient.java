import java.io.IOException;
import java.net.URI;
import java.net.http.*;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.*;

class WeatherClient {
  private static final int MAX_REQUESTS = 4;
  private static final long FIRST_DELAY_MS = 50;
  private static final Set<Integer> MAY_RECOVER = Set.of(429, 500, 502, 503, 504);
  private static final long LONGEST_WAIT_MS = 1000;
  private final String base;
  private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
  private final Map<String, Integer> lastGood = new HashMap<>();
  private int requests;

  WeatherClient(String baseUrl) {
    base = baseUrl;
  }

  Integer celsius(String city) throws InterruptedException {
    HttpRequest request = HttpRequest.newBuilder(URI.create(base + "/weather/" + city)).build();
    for (int sent = 1; ; sent++) {
      long wait = FIRST_DELAY_MS << (sent - 1);
      try {
        requests++;
        HttpResponse<String> r = http.send(request, BodyHandlers.ofString());
        if (r.statusCode() == 200) {
          lastGood.put(city, temperature(r));
          return lastGood.get(city);
        }
        if (!MAY_RECOVER.contains(r.statusCode())) return null;
        wait = r.headers().firstValueAsLong("Retry-After-Ms").orElse(wait);
      } catch (IOException e) {
        // The connection broke, which may also recover.
      }
      if (sent == MAX_REQUESTS || wait > LONGEST_WAIT_MS) return lastGood.get(city);
      Thread.sleep(wait);
    }
  }

  int requests() {
    return requests;
  }

  private static int temperature(HttpResponse<String> r) {
    return ((Number) Json.object(r.body()).get("celsius")).intValue();
  }
}
