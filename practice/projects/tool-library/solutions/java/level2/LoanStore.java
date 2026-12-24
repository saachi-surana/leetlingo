import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/** The loans that are open now. */
class LoanStore {
  /** By tool, and then by member: a member has at most one copy of a tool. */
  private final Map<String, Map<String, Loan>> loans = new TreeMap<>();

  /** Null if this member does not have the tool. */
  Loan find(String tool, String member) {
    return loans.getOrDefault(tool, Map.of()).get(member);
  }

  void save(Loan loan) {
    loans.computeIfAbsent(loan.tool(), t -> new TreeMap<>()).put(loan.member(), loan);
  }

  void remove(Loan loan) {
    loans.get(loan.tool()).remove(loan.member());
  }

  List<Loan> of(String member) {
    return all().stream().filter(loan -> loan.member().equals(member)).toList();
  }

  List<Loan> ofTool(String tool) {
    return List.copyOf(loans.getOrDefault(tool, Map.of()).values());
  }

  /** In the order of the tools, and then of the members. */
  Collection<Loan> all() {
    return loans.values().stream().flatMap(byMember -> byMember.values().stream()).toList();
  }
}
