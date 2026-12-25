import java.time.LocalDate;
import java.time.LocalDateTime;

/** How long a parcel may stay, and what it costs after that. */
class Deadlines {
  private static final int FREE_DAYS = 3;
  private static final int CENTS_PER_DAY = 150;
  private static final int MOST_CENTS = 900;

  /** The last day on which the pick-up is free. */
  static LocalDate due(LocalDateTime droppedOff) {
    return droppedOff.toLocalDate().plusDays(FREE_DAYS);
  }

  /** How many days have begun since the last free day. */
  static int daysLate(LocalDate due, LocalDateTime now) {
    return Math.max(0, now.getDayOfYear() - due.getDayOfYear());
  }

  static int fee(LocalDate due, LocalDateTime now) {
    return Math.min(MOST_CENTS, daysLate(due, now) * CENTS_PER_DAY);
  }
}
