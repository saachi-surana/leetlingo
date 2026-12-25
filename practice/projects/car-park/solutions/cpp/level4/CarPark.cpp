#include <algorithm>
#include <array>
#include <map>
#include <optional>
#include <string>
#include <utility>
#include <vector>

class CarPark {
 public:
  bool addSpace(const std::string& id, const std::string& size) {
    if (spaceCalled(id)) return false;
    spaces_[{rank(size), id}] = Space{id, rank(size)};
    return true;
  }

  std::optional<std::string> park(int time, const std::string& plate, const std::string& size) {
    if (byPlate_.contains(plate)) return std::nullopt;
    const int need = rank(size);
    for (auto& [key, s] : spaces_) { // auto&, not auto: a copy would lose the changes
      const Booking* b = s.bookingAt(time);
      if (b && b->plate == plate && !s.stay && s.size >= need) return enter(time, plate, need, s);
    }
    for (auto& [key, s] : spaces_) {
      if (s.size >= need && s.openTo(plate, time)) return enter(time, plate, need, s);
    }
    return std::nullopt;
  }

  std::optional<int> leave(int time, const std::string& plate) {
    const auto it = byPlate_.find(plate);
    if (it == byPlate_.end()) return std::nullopt;
    const int minutes = time - it->second->stay->since;
    checkout(time, plate);
    return minutes;
  }

  std::optional<std::string> find(const std::string& plate) const {
    const auto it = byPlate_.find(plate);
    if (it == byPlate_.end()) return std::nullopt;
    return it->second->id;
  }

  void setRate(const std::string& size, int cents) { rates_[rank(size)] = cents; }

  std::optional<int> checkout(int time, const std::string& plate) {
    const auto it = byPlate_.find(plate);
    if (it == byPlate_.end()) return std::nullopt;
    Space& s = *it->second;
    const int minutes = time - s.stay->since;
    const int fee = (minutes + 59) / 60 * rates_[s.size];
    paid_[plate] += fee; // [] starts a missing key at 0
    s.stay.reset();
    byPlate_.erase(it);
    visits_[plate].push_back(s.id + ":" + std::to_string(minutes));
    admitWaiting(time);
    return fee;
  }

  int revenue() const {
    int total = 0;
    for (const auto& [plate, cents] : paid_) total += cents;
    return total;
  }

  std::vector<std::string> topPayers(int n) const {
    std::vector<std::pair<std::string, int>> rows;
    for (const auto& [plate, cents] : paid_) {
      if (cents > 0) rows.emplace_back(plate, cents);
    }
    // The map is in plate order, and a stable sort keeps that order among equals.
    std::stable_sort(rows.begin(), rows.end(), [](const auto& a, const auto& b) { return a.second > b.second; });
    std::vector<std::string> out;
    for (const auto& [plate, cents] : rows) {
      if (static_cast<int>(out.size()) == n) break;
      out.push_back(plate + ":" + std::to_string(cents));
    }
    return out;
  }

  std::optional<std::string> book(int time, const std::string& plate, const std::string& size, int start, int end) {
    if (end <= start || start < time) return std::nullopt;
    for (auto& [key, s] : spaces_) {
      const bool clash = std::any_of(s.bookings.begin(), s.bookings.end(), [&](const Booking& b) { return b.start < end && start < b.end; });
      const bool occupied = s.stay && start <= time;
      if (s.size < rank(size) || clash || occupied) continue;
      s.bookings.push_back({plate, start, end});
      return s.id;
    }
    return std::nullopt;
  }

  bool cancelBooking(const std::string& plate, int start) {
    for (auto& [key, s] : spaces_) {
      // erase_if returns how many it removed.
      if (std::erase_if(s.bookings, [&](const Booking& b) { return b.plate == plate && b.start == start; }) > 0) return true;
    }
    return false;
  }

  int freeSpaces(int time) const {
    return static_cast<int>(std::count_if(spaces_.begin(), spaces_.end(), [&](const auto& item) { return !item.second.stay && !item.second.bookingAt(time); }));
  }

  std::optional<std::string> parkOrWait(int time, const std::string& plate, const std::string& size) {
    const std::optional<std::string> space = park(time, plate, size);
    const bool known = byPlate_.contains(plate) || std::any_of(waiters_.begin(), waiters_.end(), [&](const Waiter& w) { return w.plate == plate; });
    if (!space && !known) waiters_.push_back({plate, size});
    return space;
  }

  std::vector<std::string> waiting() const {
    std::vector<std::string> plates;
    for (const Waiter& w : waiters_) plates.push_back(w.plate);
    return plates;
  }

  bool stopWaiting(const std::string& plate) {
    return std::erase_if(waiters_, [&](const Waiter& w) { return w.plate == plate; }) > 0;
  }

  bool moveTo(int time, const std::string& plate, const std::string& space) {
    const auto it = byPlate_.find(plate);
    Space* to = spaceCalled(space);
    if (it == byPlate_.end() || !to) return false;
    Space* from = it->second;
    if (to->size < from->stay->size || !to->openTo(plate, time)) return false;
    to->stay = from->stay;
    from->stay.reset(); // the line above made a copy, so the old one must go
    it->second = to;
    admitWaiting(time);
    return true;
  }

  std::vector<std::string> visits(const std::string& plate) const {
    const auto it = visits_.find(plate);
    return it == visits_.end() ? std::vector<std::string>{} : it->second;
  }

 private:
  struct Stay {
    std::string plate;
    int size;
    int since;
  };

  struct Booking {
    std::string plate;
    int start;
    int end;
  };

  struct Space {
    std::string id;
    int size = 0;
    std::optional<Stay> stay = {}; // empty when nobody is parked here
    std::vector<Booking> bookings = {};

    const Booking* bookingAt(int time) const {
      for (const Booking& b : bookings) {
        if (b.start <= time && time < b.end) return &b;
      }
      return nullptr;
    }

    bool openTo(const std::string& plate, int time) const {
      const Booking* b = bookingAt(time);
      return !stay && (!b || b->plate == plate);
    }
  };

  struct Waiter {
    std::string plate;
    std::string size;
  };

  /** Smallest first, then by id: the order in which spaces are offered. */
  std::map<std::pair<int, std::string>, Space> spaces_;
  std::map<std::string, Space*> byPlate_; // safe: a std::map never moves its elements
  std::array<int, 3> rates_ = {}; // by rank; {} sets them all to 0
  std::map<std::string, int> paid_; // by plate
  std::vector<Waiter> waiters_;
  std::map<std::string, std::vector<std::string>> visits_; // by plate

  static int rank(const std::string& size) { return size == "small" ? 0 : size == "medium" ? 1 : 2; }

  Space* spaceCalled(const std::string& id) {
    for (auto& [key, s] : spaces_) {
      if (s.id == id) return &s;
    }
    return nullptr;
  }

  std::string enter(int time, const std::string& plate, int size, Space& s) {
    s.stay = Stay{plate, size, time};
    byPlate_[plate] = &s;
    stopWaiting(plate);
    return s.id;
  }

  /** Try everyone once, in order; park() takes the successful ones off the list. */
  void admitWaiting(int time) {
    // Loop over a copy: removing from a vector while looping over it is undefined behavior.
    const std::vector<Waiter> line = waiters_;
    for (const Waiter& w : line) park(time, w.plate, w.size);
  }
};
