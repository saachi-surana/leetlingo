import java.util.*;

class RateLimiter {
  private static class Client {
    final int limit;
    final int window;
    int used;
    int current; // number of the window that "used" belongs to

    Client(int limit, int window) {
      this.limit = limit;
      this.window = window;
    }

    int remaining(int time) {
      if (time / window != current) {
        current = time / window;
        used = 0;
      }
      return limit - used;
    }
  }

  private final Map<String, Client> clients = new HashMap<>();

  void configure(String client, int limit, int window) {
    clients.put(client, new Client(limit, window));
  }

  boolean allow(int time, String client) {
    Client c = clients.get(client);
    if (c == null || c.remaining(time) <= 0) {
      return false;
    }
    c.used++;
    return true;
  }

  Integer remaining(int time, String client) {
    Client c = clients.get(client);
    return c == null ? null : c.remaining(time);
  }
}
