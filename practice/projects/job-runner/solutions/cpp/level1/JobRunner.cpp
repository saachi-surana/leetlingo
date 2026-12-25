#include <map>
#include <optional>
#include <string>

class JobRunner {
 public:
  bool add(const std::string& job, int priority) { return create(job, priority) != nullptr; }

  std::optional<std::string> next() {
    Job* best = nullptr;
    for (auto& [id, j] : jobs_) { // auto&, not auto: a copy would lose the changes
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
    return true;
  }

  std::optional<std::string> status(const std::string& job) {
    const Job* j = find(job);
    if (!j) return std::nullopt;
    return name(j->status);
  }

 private:
  enum class Status { waiting, running, done };

  struct Job {
    std::string id;
    int priority = 0;
    int order = 0;
    Status status = Status::waiting;
  };

  std::map<std::string, Job> jobs_;

  static std::string name(Status status) {
    switch (status) { // no default, so the compiler warns when a case is missing
      case Status::waiting: return "waiting";
      case Status::running: return "running";
      case Status::done: return "done";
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
};
