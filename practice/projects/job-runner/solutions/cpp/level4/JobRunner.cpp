#include <algorithm>
#include <map>
#include <optional>
#include <set>
#include <string>
#include <vector>

class JobRunner {
 public:
  bool add(const std::string& job, int priority) { return create(job, priority) != nullptr; }

  std::optional<std::string> next() {
    Job* best = nullptr;
    for (auto& [id, j] : jobs_) { // auto&, not auto: a copy would lose the changes
      refresh(j);
      if (j.status == Status::waiting && (!best || before(j, *best))) best = &j;
    }
    if (!best) return std::nullopt;
    best->status = Status::running;
    record(*best, "start");
    return best->id;
  }

  bool finish(const std::string& job) {
    Job* j = find(job);
    if (!j || j->status != Status::running) return false;
    j->status = Status::done;
    j->ranOnce = true;
    j->failures = 0;
    record(*j, "finish");
    for (Job* d : j->dependents) {
      d->needs.erase(j);
      refresh(*d);
    }
    if (j->every > 0) {
      j->due += std::max(1, (now_ - j->due) / j->every) * j->every;
      j->start = j->due;
      j->status = Status::scheduled;
      refresh(*j);
    }
    return true;
  }

  std::optional<std::string> status(const std::string& job) {
    Job* j = find(job);
    if (!j) return std::nullopt;
    refresh(*j);
    return name(j->status);
  }

  bool addAfter(const std::string& job, int priority, const std::vector<std::string>& needs) {
    if (find(job)) return false;
    for (const std::string& id : needs) {
      const Job* need = find(id);
      if (!need || need->status == Status::cancelled || need->status == Status::failed) return false;
    }
    Job* j = create(job, priority);
    for (const std::string& id : needs) {
      Job* need = find(id);
      if (need->ranOnce) continue;
      j->needs.insert(need);
      need->dependents.push_back(j);
    }
    if (!j->needs.empty()) j->status = Status::blocked;
    return true;
  }

  int cancel(const std::string& job) {
    Job* j = find(job);
    return j ? cancel(*j, nullptr) : 0;
  }

  std::vector<std::string> plan() const {
    std::set<const Job*> left;
    for (const auto& [id, j] : jobs_) {
      if (notStarted(j)) left.insert(&j);
    }
    std::vector<std::string> out;
    while (!left.empty()) {
      const Job* best = nullptr;
      for (const Job* j : left) {
        const bool ready = std::none_of(j->needs.begin(), j->needs.end(), [&](const Job* need) { return left.contains(need); });
        if (ready && (!best || before(*j, *best))) best = j;
      }
      left.erase(best);
      out.push_back(best->id);
    }
    return out;
  }

  bool addAt(const std::string& job, int priority, int start) { return addEvery(job, priority, start, 0); }

  bool addEvery(const std::string& job, int priority, int start, int every) {
    Job* j = create(job, priority);
    if (!j) return false;
    j->due = start;
    j->every = every;
    j->start = start;
    return true;
  }

  std::optional<std::string> nextAt(int time) {
    now_ = time;
    return next();
  }

  bool finishAt(int time, const std::string& job) {
    now_ = time;
    return finish(job);
  }

  bool setRetries(const std::string& job, int times, int delay) {
    Job* j = find(job);
    if (!j) return false;
    j->retries = times;
    j->delay = delay;
    return true;
  }

  std::optional<int> fail(int time, const std::string& job) {
    now_ = time;
    Job* j = find(job);
    if (!j || j->status != Status::running) return std::nullopt;
    record(*j, "fail");
    if (j->failures < j->retries) {
      j->start = time + (j->delay << j->failures++); // the delay doubles each time
      j->status = Status::scheduled;
      return j->start;
    }
    j->status = Status::failed;
    cancelDependents(*j, j);
    return std::nullopt;
  }

  bool retry(int time, const std::string& job) {
    now_ = time;
    Job* j = find(job);
    if (!j || j->status != Status::failed) return false;
    j->status = Status::waiting;
    j->start = time;
    j->failures = 0;
    for (auto& [id, other] : jobs_) {
      if (other.cancelledBy != j) continue;
      other.cancelledBy = nullptr;
      other.status = Status::blocked;
    }
    return true;
  }

  std::vector<std::string> log(const std::string& job) {
    const Job* j = find(job);
    return j ? j->log : std::vector<std::string>{};
  }

 private:
  enum class Status { waiting, blocked, scheduled, running, done, failed, cancelled };

  struct Job {
    std::string id;
    int priority = 0;
    int order = 0;
    Status status = Status::waiting;
    // Pointers to other jobs are safe: a std::map never moves its elements.
    std::set<Job*> needs = {}; // not yet done
    std::vector<Job*> dependents = {};
    int due = 0; // the regular due time
    int every = 0; // 0 for a job that runs once
    bool ranOnce = false;
    int start = 0; // when it may start: "due", or later for a retry
    int retries = 0;
    int delay = 0;
    int failures = 0; // since the last finish or manual retry
    Job* cancelledBy = nullptr;
    std::vector<std::string> log = {};
  };

  std::map<std::string, Job> jobs_;
  int now_ = 0;

  static std::string name(Status status) {
    switch (status) { // no default, so the compiler warns when a case is missing
      case Status::waiting: return "waiting";
      case Status::blocked: return "blocked";
      case Status::scheduled: return "scheduled";
      case Status::running: return "running";
      case Status::done: return "done";
      case Status::failed: return "failed";
      case Status::cancelled: return "cancelled";
    }
    return "";
  }

  /** Whether a goes ahead of b in the line. */
  static bool before(const Job& a, const Job& b) { return a.priority != b.priority ? a.priority > b.priority : a.order < b.order; }

  /** A pointer because a reference cannot be "none". The map still owns the job. */
  Job* find(const std::string& id) {
    const auto it = jobs_.find(id);
    return it == jobs_.end() ? nullptr : &it->second;
  }

  Job* create(const std::string& id, int priority) {
    const int order = static_cast<int>(jobs_.size());
    const auto [it, added] = jobs_.try_emplace(id, Job{id, priority, order});
    return added ? &it->second : nullptr;
  }

  static bool notStarted(const Job& j) { return j.status == Status::waiting || j.status == Status::blocked || j.status == Status::scheduled; }

  /** Settle a job that has not started: blocked, scheduled or waiting. */
  void refresh(Job& j) const {
    if (!notStarted(j)) return;
    j.status = !j.needs.empty() ? Status::blocked : j.start > now_ ? Status::scheduled : Status::waiting;
  }

  void record(Job& j, const std::string& event) const { j.log.push_back(std::to_string(now_) + ":" + event); }

  /** Cancel a job and all that need it. "cause" is the failed job, if any. */
  static int cancel(Job& j, Job* cause) {
    if (!notStarted(j)) return 0;
    j.status = Status::cancelled;
    j.cancelledBy = cause;
    return 1 + cancelDependents(j, cause);
  }

  static int cancelDependents(Job& j, Job* cause) {
    int count = 0;
    for (Job* d : j.dependents) {
      if (d->needs.contains(&j)) count += cancel(*d, cause);
    }
    return count;
  }
};
