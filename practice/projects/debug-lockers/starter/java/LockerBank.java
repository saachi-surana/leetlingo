import java.util.EnumMap;
import java.util.Map;
import java.util.TreeSet;

/** Knows which lockers are free. Both screens use it, so every method holds the lock. */
class LockerBank {
  private final Map<Size, TreeSet<Integer>> free = new EnumMap<>(Size.class);
  private int lockers = 0;

  LockerBank(int small, int medium, int large) {
    build(Size.S, small);
    build(Size.M, medium);
    build(Size.L, large);
  }

  private void build(Size size, int count) {
    TreeSet<Integer> numbers = new TreeSet<>();
    for (int i = 0; i < count; i++) numbers.add(++lockers);
    free.put(size, numbers);
  }

  /** The best free locker for a parcel of this size, or null. */
  synchronized Integer find(Size parcel) {
    for (Size size : Size.values()) {
      if (size.compareTo(parcel) >= 0 && !free.get(size).isEmpty()) return free.get(size).first();
    }
    return null;
  }

  synchronized void take(int locker) {
    for (TreeSet<Integer> numbers : free.values()) numbers.remove(locker);
  }

  synchronized void release(int locker, Size size) {
    free.get(size).add(locker);
  }

  synchronized int countFree(Size size) {
    return free.get(size).size();
  }
}
