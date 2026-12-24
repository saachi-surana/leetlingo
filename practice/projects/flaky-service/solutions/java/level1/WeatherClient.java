import java.io.IOException;
import java.net.URI;
import java.net.http.*;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.*;

class WeatherClient {
  private final String base;
  private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();

  WeatherClient(String baseUrl) {
    base = baseUrl;
  }

  Integer celsius(String city) throws InterruptedException {
    HttpRequest request = HttpRequest.newBuilder(URI.create(base + "/weather/" + city)).build();
    try {
      HttpResponse<String> r = http.send(request, BodyHandlers.ofString());
      return r.statusCode() == 200 ? temperature(r) : null;
    } catch (IOException e) {
      return null;
    }
  }

  private static int temperature(HttpResponse<String> r) {
    return ((Number) Json.object(r.body()).get("celsius")).intValue();
  }
}
