import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Map;

/** Talks to the catalog service. Used by several teams, so do not change it. */
class ApiClient {
  /** What came back. "etag" is null when the server sent none. */
  record Reply(int status, String etag, Map<String, Object> body) {}

  private final String base;
  private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();

  ApiClient(String base) {
    this.base = base;
  }

  /** Any answer counts as a reply, including errors. Throws only if there was no answer. */
  Reply get(String path, Map<String, String> headers) {
    HttpRequest.Builder request = HttpRequest.newBuilder(URI.create(base + path));
    headers.forEach(request::header);
    try {
      HttpResponse<String> r = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
      Map<String, Object> body = r.body().isEmpty() ? Map.of() : Json.object(r.body());
      return new Reply(r.statusCode(), r.headers().firstValue("ETag").orElse(null), body);
    } catch (IOException e) {
      throw new IllegalStateException("no answer from " + path, e);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new IllegalStateException("interrupted", e);
    }
  }
}
