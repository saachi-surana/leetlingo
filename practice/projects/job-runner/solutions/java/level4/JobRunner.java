import java.util.*;

class JobRunner {
  private static class Job {
    final String id;
    final int priority;
    final int order;
    String status = "waiting";
    final Set<Job> needs = new HashSet<>(); // not yet done
    final List<Job> dependents = new ArrayList<>();
    int due; // the regular due time
    int every; // 0 for a job that runs once
    boolean ranOnce;
    int start; // when it may start: "due", or later for a retry
    int retries;
    int delay;
    int failures; // since the last finish or manual retry
    Job cancelledBy;
    final List<String> log = new ArrayList<>();

    Job(String id, int priority, int order) {
      this.id = id;
      this.priority = priority;
      this.order = order;
    }
  }

  private static final Comparator<Job> LINE = Comparator.comparingInt((Job j) -> -j.priority).thenComparingInt(j -> j.order);

  private final Map<String, Job> jobs = new LinkedHashMap<>();
  private int now;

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
    jobs.values().forEach(this::refresh);
    Job best = jobs.values().stream().filter(j -> j.status.equals("waiting")).min(LINE).orElse(null);
    if (best == null) return null;
    best.status = "running";
    best.log.add(now + ":start");
    return best.id;
  }

  boolean finish(String job) {
    Job j = jobs.get(job);
    if (j == null || !j.status.equals("running")) return false;
    j.status = "done";
    j.log.add(now + ":finish");
    j.failures = 0;
    j.ranOnce = true;
    for (Job d : j.dependents) {
      d.needs.remove(j);
      refresh(d);
    }
    if (j.every > 0) {
      j.due += Math.max(1, (now - j.due) / j.every) * j.every;
      j.status = "scheduled";
      j.start = j.due;
      refresh(j);
    }
    return true;
  }

  String status(String job) {
    Job j = jobs.get(job);
    if (j != null) refresh(j);
    return j == null ? null : j.status;
  }

  /** Settle a job that has not started: blocked, scheduled or waiting. */
  private void refresh(Job j) {
    if (!List.of("blocked", "scheduled", "waiting").contains(j.status)) return;
    j.status = !j.needs.isEmpty() ? "blocked" : j.start > now ? "scheduled" : "waiting";
  }

  boolean addAfter(String job, int priority, List<String> needs) {
    if (jobs.containsKey(job)) return false;
    for (String n : needs) {
      Job need = jobs.get(n);
      if (need == null || need.status.equals("cancelled") || need.status.equals("failed")) return false;
    }
    Job j = create(job, priority);
    for (String n : needs) {
      Job need = jobs.get(n);
      if (need.ranOnce) continue;
      j.needs.add(need);
      need.dependents.add(j);
    }
    if (!j.needs.isEmpty()) j.status = "blocked";
    return true;
  }

  int cancel(String job) {
    Job j = jobs.get(job);
    return j == null ? 0 : cancel(j, null);
  }

  /** Cancel a job and all that need it. "cause" is the failed job, if any. */
  private int cancel(Job j, Job cause) {
    if (!List.of("waiting", "blocked", "scheduled").contains(j.status)) return 0;
    j.status = "cancelled";
    j.cancelledBy = cause;
    return 1 + cancelDependents(j, cause);
  }

  private int cancelDependents(Job j, Job cause) {
    int count = 0;
    for (Job d : j.dependents) if (d.needs.contains(j)) count += cancel(d, cause);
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

  boolean addAt(String job, int priority, int start) {
    return addEvery(job, priority, start, 0);
  }

  boolean addEvery(String job, int priority, int start, int every) {
    Job j = create(job, priority);
    if (j == null) return false;
    j.due = start;
    j.every = every;
    j.start = start;
    return true;
  }

  String nextAt(int time) {
    now = time;
    return next();
  }

  boolean finishAt(int time, String job) {
    now = time;
    return finish(job);
  }

  boolean setRetries(String job, int times, int delay) {
    Job j = jobs.get(job);
    if (j == null) return false;
    j.retries = times;
    j.delay = delay;
    return true;
  }

  Integer fail(int time, String job) {
    now = time;
    Job j = jobs.get(job);
    if (j == null || !j.status.equals("running")) return null;
    j.log.add(time + ":fail");
    if (j.failures < j.retries) {
      j.start = time + (j.delay << j.failures++);
      j.status = "scheduled";
      return j.start;
    }
    j.status = "failed";
    cancelDependents(j, j);
    return null;
  }

  boolean retry(int time, String job) {
    now = time;
    Job j = jobs.get(job);
    if (j == null || !j.status.equals("failed")) return false;
    j.status = "waiting";
    j.start = time;
    j.failures = 0;
    for (Job other : jobs.values()) {
      if (other.cancelledBy != j) continue;
      other.cancelledBy = null;
      other.status = "blocked";
    }
    return true;
  }

  List<String> log(String job) {
    Job j = jobs.get(job);
    return j == null ? List.of() : j.log;
  }
}
