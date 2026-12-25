import java.util.*;

class JobRunner {
  private static class Job {
    final String id;
    final int priority;
    final int order;
    String status = "waiting";
    final Set<Job> needs = new HashSet<>(); // not yet done
    final List<Job> dependents = new ArrayList<>();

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
    for (Job d : j.dependents) {
      d.needs.remove(j);
      if (d.needs.isEmpty() && d.status.equals("blocked")) d.status = "waiting";
    }
    return true;
  }

  String status(String job) {
    Job j = jobs.get(job);
    return j == null ? null : j.status;
  }

  boolean addAfter(String job, int priority, List<String> needs) {
    if (jobs.containsKey(job)) return false;
    for (String n : needs) {
      Job need = jobs.get(n);
      if (need == null || need.status.equals("cancelled")) return false;
    }
    Job j = create(job, priority);
    for (String n : needs) {
      Job need = jobs.get(n);
      if (need.status.equals("done")) continue;
      j.needs.add(need);
      need.dependents.add(j);
    }
    if (!j.needs.isEmpty()) j.status = "blocked";
    return true;
  }

  int cancel(String job) {
    Job j = jobs.get(job);
    return j == null ? 0 : cancel(j);
  }

  private int cancel(Job j) {
    if (!List.of("waiting", "blocked", "scheduled").contains(j.status)) return 0;
    j.status = "cancelled";
    int count = 1;
    for (Job d : j.dependents) if (d.needs.contains(j)) count += cancel(d);
    return count;
  }

  List<String> plan() {
    List<Job> left = new ArrayList<>();
    Set<Job> pending = new HashSet<>();
    for (Job j : jobs.values()) if (List.of("waiting", "blocked", "scheduled").contains(j.status)) left.add(j);
    pending.addAll(left);
    List<String> out = new ArrayList<>();
    while (!left.isEmpty()) {
      Job best = left.stream().filter(j -> Collections.disjoint(j.needs, pending)).min(LINE).get();
      left.remove(best);
      pending.remove(best);
      out.add(best.id);
    }
    return out;
  }
}
