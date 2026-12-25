import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/** The front desk. Every method answers with a value or with one of the Codes. */
class ToolLibrary {
  private static final int MAX_RENEWALS = 2;

  /** What a late day costs, by tool. */
  private final Map<String, Integer> dailyFees = new TreeMap<>();
  private final Map<String, Integer> copies = new TreeMap<>();
  private final LoanStore loans = new LoanStore();
  private final Accounts accounts = new Accounts();
  private final History history = new History();
  private final Members members;

  ToolLibrary(String baseUrl) {
    members = new Members(baseUrl);
  }

  String addTool(String tool, int dailyFee) {
    if (dailyFees.containsKey(tool)) return Codes.EXISTS;
    dailyFees.put(tool, dailyFee);
    copies.put(tool, 1);
    return Codes.OK;
  }

  String addCopies(String tool, int count) {
    if (!dailyFees.containsKey(tool)) return Codes.NO_TOOL;
    if (count < 1) return Codes.COUNT;
    copies.merge(tool, count, Integer::sum);
    return Codes.OK;
  }

  String borrow(String name, String tool, int day) {
    if (!dailyFees.containsKey(tool)) return Codes.NO_TOOL;
    String problem = checkMember(name, day);
    if (problem != null) return problem;
    if (!isAvailable(tool)) return Codes.TAKEN;
    if (loans.find(tool, name) != null) return Codes.HAS_IT;
    Member member = members.find(name, day);
    if (loans.of(name).size() >= member.maxLoans()) return Codes.LIMIT;
    loans.save(new Loan(tool, name, day + member.loanDays(), 0));
    history.add(tool, day, "borrow", name);
    return Codes.OK;
  }

  String renew(String name, String tool, int day) {
    if (!dailyFees.containsKey(tool)) return Codes.NO_TOOL;
    String problem = checkMember(name, day);
    if (problem != null) return problem;
    Loan loan = loans.find(tool, name);
    if (loan == null) return Codes.NOT_OUT;
    if (loan.daysLate(day) > 0) return Codes.OVERDUE;
    if (loan.renewals() >= MAX_RENEWALS) return Codes.LIMIT;
    loans.save(loan.renewed(members.find(name, day).loanDays()));
    history.add(tool, day, "renew", name);
    return Codes.OK;
  }

  String giveBack(String tool, int day) {
    if (!dailyFees.containsKey(tool)) return Codes.NO_TOOL;
    List<Loan> out = loans.ofTool(tool);
    if (out.isEmpty()) return Codes.NOT_OUT;
    if (out.size() > 1) return Codes.WHICH;
    return close(out.get(0), day);
  }

  String giveBackFrom(String name, String tool, int day) {
    if (!dailyFees.containsKey(tool)) return Codes.NO_TOOL;
    Loan loan = loans.find(tool, name);
    return loan == null ? Codes.NOT_OUT : close(loan, day);
  }

  private String close(Loan loan, int day) {
    int late = loan.daysLate(day);
    if (late > 0) accounts.chargeLate(members.find(loan.member(), day), late, dailyFees.get(loan.tool()));
    loans.remove(loan);
    history.add(loan.tool(), day, "return", loan.member());
    return Codes.OK;
  }

  /** Tools that somebody could take home now. */
  List<String> available() {
    return dailyFees.keySet().stream().filter(this::isAvailable).toList();
  }

  private boolean isAvailable(String tool) {
    return loans.ofTool(tool).size() < copies.get(tool);
  }

  /** Loans past their due day, the latest first, as "tool member days". */
  List<String> overdue(int day) {
    List<Loan> late = new ArrayList<>(loans.all());
    late.removeIf(loan -> loan.daysLate(day) == 0);
    late.sort((a, b) -> b.daysLate(day) - a.daysLate(day));
    return late.stream().map(loan -> loan.tool() + " " + loan.member() + " " + loan.daysLate(day)).toList();
  }

  int owes(String name) {
    return accounts.owedBy(name);
  }

  int pay(String name, int cents) {
    return accounts.pay(name, cents);
  }

  List<String> history(String tool) {
    return history.of(tool);
  }

  /** Why this member may not borrow now, or null if there is no reason. */
  private String checkMember(String name, int day) {
    Member member = members.find(name, day);
    if (member == null) return Codes.NO_MEMBER;
    if (!member.active()) return Codes.INACTIVE;
    if (accounts.isBlocked(name)) return Codes.OWES;
    return null;
  }
}
