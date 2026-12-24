import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/** The loans that are open now. */
class LoanStore {
  private final Map<String, Loan> loans = new TreeMap<>();

  /** Null if the tool is not out. */
  Loan find(String tool) {
    return loans.get(tool);
  }

  void save(Loan loan) {
    loans.put(loan.tool(), loan);
  }

  void remove(Loan loan) {
    loans.remove(loan.tool());
  }

  List<Loan> of(String member) {
    return loans.values().stream().filter(loan -> loan.member().equals(member)).toList();
  }

  /** In the order of the tools. */
  Collection<Loan> all() {
    return loans.values();
  }
}
