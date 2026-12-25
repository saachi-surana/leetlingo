import java.util.*;

class JobRunner {
  private static class Job {
    final String id;
    final int priority;
    final int order;
    String status = "waiting";

    Job(String id, int priority, int order) {
      this.id = id;
      this.priority = priority;
      this.order = order;
    }
  }

  private static final Comparator<Job> LINE = Comparator.comparingInt((Job j) -> -j.priority).thenComparingInt(j -> j.order);

  private final Map<String, Job> jobs = new LinkedHashMap<>();

  boolean add(String job, int priority) {
    return create(job, priority) != null;
  }

  private Job create(String id, int priority) {
    if (jobs.containsKey(id)) return null;
    Job j = new Job(id, priority, jobs.size());
    jobs.put(id, j);
    return j;
  }

  String next() {
    Job best = jobs.values().stream().filter(j -> j.status.equals("waiting")).min(LINE).orElse(null);
    if (best == null) return null;
    best.status = "running";
    return best.id;
  }

  boolean finish(String job) {
    Job j = jobs.get(job);
    if (j == null || !j.status.equals("running")) return false;
    j.status = "done";
    return true;
  }

  String status(String job) {
    Job j = jobs.get(job);
    return j == null ? null : j.status;
  }
}
