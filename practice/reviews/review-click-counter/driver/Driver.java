import java.util.concurrent.CountDownLatch;

class Driver {
  /** Eight threads record the same page as fast as they can. */
  static int hammer(int perThread) throws InterruptedException {
    ClickCounter counter = new ClickCounter();
    CountDownLatch start = new CountDownLatch(1);
    Thread[] threads = new Thread[8];
    for (int i = 0; i < threads.length; i++) {
      threads[i] = new Thread(() -> {
        try {
          start.await();
        } catch (InterruptedException e) {
          return;
        }
        for (int k = 0; k < perThread; k++) counter.record("home");
      });
      threads[i].start();
    }
    start.countDown();
    for (Thread t : threads) t.join();
    return counter.count("home");
  }
}
