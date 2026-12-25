import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.HashMap;
import java.util.Map;

/** Asks the member service, which belongs to another team. */
class Members {
  private final String base;
  private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
  /** We promised to ask at most once a day about each member. A null means unknown. */
  private final Map<String, Member> answers = new HashMap<>();
  private int answersFrom = -1;

  Members(String base) {
    this.base = base;
  }

  /** The member as of this day, or null if there is no such member. */
  Member find(String name, int day) {
    if (day != answersFrom) {
      answers.clear();
      answersFrom = day;
    }
    if (!answers.containsKey(name)) answers.put(name, ask(name, day));
    return answers.get(name);
  }

  private Member ask(String name, int day) {
    HttpRequest request = HttpRequest.newBuilder(URI.create(base + "/members/" + name + "?day=" + day)).build();
    try {
      HttpResponse<String> r = http.send(request, HttpResponse.BodyHandlers.ofString());
      if (r.statusCode() == 404) return null;
      if (r.statusCode() != 200) throw new IllegalStateException("member service: HTTP " + r.statusCode());
      Map<String, Object> body = Json.object(r.body());
      return new Member(name, (String) body.get("plan"), (Boolean) body.get("active"));
    } catch (IOException e) {
      throw new IllegalStateException("member service: no answer", e);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new IllegalStateException("interrupted", e);
    }
  }
}
