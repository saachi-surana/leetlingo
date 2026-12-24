import java.util.EnumMap;
import java.util.HashMap;
import java.util.Map;
import java.util.TreeSet;

/** Knows which lockers are free. Both screens use it, so every method holds the lock. */
class LockerBank {
  private final Map<Size, TreeSet<Integer>> free = new EnumMap<>(Size.class);
  private final Map<Integer, Size> sizes = new HashMap<>();
  private int lockers = 0;

  LockerBank(int small, int medium, int large) {
    build(Size.S, small);
    build(Size.M, medium);
    build(Size.L, large);
  }

  private void build(Size size, int count) {
    TreeSet<Integer> numbers = new TreeSet<>();
    for (int i = 0; i < count; i++) {
      numbers.add(++lockers);
      sizes.put(lockers, size);
    }
    free.put(size, numbers);
  }

  /** Finds the best free locker for a parcel of this size and takes it, in one step. Null if there is none. */
  synchronized Integer take(Size parcel) {
    for (Size size : Size.values()) {
      if (size.compareTo(parcel) >= 0 && !free.get(size).isEmpty()) return free.get(size).pollFirst();
    }
    return null;
  }

  /** By the size of the locker: the parcel in it may have been smaller. */
  synchronized void release(int locker) {
    free.get(sizes.get(locker)).add(locker);
  }

  synchronized int countFree(Size size) {
    return free.get(size).size();
  }
}
