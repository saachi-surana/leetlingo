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
    return best->id;
  }

  bool finish(const std::string& job) {
    Job* j = find(job);
    if (!j || j->status != Status::running) return false;
    j->status = Status::done;
    j->ranOnce = true;
    for (Job* d : j->dependents) {
      d->needs.erase(j);
      refresh(*d);
    }
    if (j->every > 0) {
      j->due += std::max(1, (now_ - j->due) / j->every) * j->every;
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
      if (!need || need->status == Status::cancelled) return false;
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
    return j ? cancel(*j) : 0;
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

 private:
  enum class Status { waiting, blocked, scheduled, running, done, cancelled };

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
    j.status = !j.needs.empty() ? Status::blocked : j.due > now_ ? Status::scheduled : Status::waiting;
  }

  /** Cancel a job and all that need it. */
  static int cancel(Job& j) {
    if (!notStarted(j)) return 0;
    j.status = Status::cancelled;
    int count = 1;
    for (Job* d : j.dependents) {
      if (d->needs.contains(&j)) count += cancel(*d);
    }
    return count;
  }
};
