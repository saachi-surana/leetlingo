class Driver {
  static long hammer(int perThread) throws InterruptedException {
    VoteTally tally = new VoteTally();
    Thread[] threads = new Thread[8];
    for (int i = 0; i < threads.length; i++) {
      String choice = i % 2 == 0 ? "yes" : "no";
      threads[i] = new Thread(() -> {
        for (int k = 0; k < perThread; k++) tally.vote(choice);
      });
      threads[i].start();
    }
    for (Thread t : threads) t.join();
    return tally.total();
  }
}
