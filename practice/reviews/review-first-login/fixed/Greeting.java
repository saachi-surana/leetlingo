import java.util.HashMap;
import java.util.Map;

/** Chooses a greeting from the login history. */
class Greeting {
  private final Map<String, Integer> logins = new HashMap<>();

  String login(String user) {
    int count = logins.getOrDefault(user, 0);
    logins.put(user, count + 1);
    return count == 0 ? "Welcome" : "Welcome back";
  }
}
