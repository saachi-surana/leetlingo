import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

/** Stands in for the real doors. The tests decide what happens while the next one opens. */
class Doors {
  private boolean jamNext = false;
  private Runnable duringNext = null;

  synchronized void jamNext() {
    jamNext = true;
  }

  synchronized void duringNext(Runnable action) {
    duringNext = action;
  }

  /** Opens a door, and returns when it is open. False if it jams. */
  boolean open(int locker) {
    boolean jams;
    Runnable action;
    synchronized (this) {
      jams = jamNext;
      action = duringNext;
      jamNext = false;
      duringNext = null;
    }
    if (action != null) runAtTheOtherScreen(action, locker);
    return !jams;
  }

  /** In another thread. The limit is only there to report code that would wait forever. */
  private static void runAtTheOtherScreen(Runnable action, int locker) {
    try {
      CompletableFuture.runAsync(action, task -> {
        Thread screen = new Thread(task);
        screen.setDaemon(true);
        screen.start();
      }).get(3, TimeUnit.SECONDS);
    } catch (TimeoutException e) {
      throw new IllegalStateException("the other screen had to wait for the door of locker " + locker);
    } catch (Exception e) {
      throw new IllegalStateException("the drop-off at the other screen failed", e);
    }
  }
}
