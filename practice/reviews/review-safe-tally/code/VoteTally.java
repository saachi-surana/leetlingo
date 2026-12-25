import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.LongAdder;

/** Counts votes from many threads. */
class VoteTally {
  private final Map<String, LongAdder> votes = new ConcurrentHashMap<>();

  void vote(String choice) {
    votes.computeIfAbsent(choice, k -> new LongAdder()).increment();
  }

  long total() {
    return votes.values().stream().mapToLong(LongAdder::sum).sum();
  }
}
