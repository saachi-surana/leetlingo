import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** The members of a sports club. */
class Directory {
  private static class Member {
    String email;
    String name;
    int lastVisit;

    Member(String email, String name, int lastVisit) {
      this.email = email;
      this.name = name;
      this.lastVisit = lastVisit;
    }
  }

  /** In the order in which they joined. */
  private final List<Member> members = new ArrayList<>();
  /** Where each email is in the list, because the entrance gate searches all day. */
  private final Map<String, Integer> places = new HashMap<>();

  boolean join(String email, String name, int year) {
    if (places.containsKey(email)) return false;
    places.put(email, members.size());
    members.add(new Member(email, name, year));
    return true;
  }

  String find(String email) {
    Member member = memberWith(email);
    return member == null ? null : member.name;
  }

  boolean rename(String email, String name) {
    Member member = memberWith(email);
    if (member == null) return false;
    member.name = name;
    return true;
  }

  boolean changeEmail(String email, String newEmail) {
    Member member = memberWith(email);
    if (member == null || places.containsKey(newEmail)) return false;
    member.email = newEmail;
    places.put(newEmail, places.remove(email));
    return true;
  }

  boolean visit(String email, int year) {
    Member member = memberWith(email);
    if (member == null) return false;
    member.lastVisit = Math.max(member.lastVisit, year);
    return true;
  }

  Integer lastVisit(String email) {
    Member member = memberWith(email);
    return member == null ? null : member.lastVisit;
  }

  boolean leave(String email) {
    Integer place = places.remove(email);
    if (place == null) return false;
    members.remove((int) place);
    updatePlaces(); // everybody behind this member has moved up
    return true;
  }

  /** The yearly cleanup. */
  int removeInactive(int year) {
    int removed = 0;
    for (int i = 0; i < members.size(); i++) {
      if (members.get(i).lastVisit < year) {
        members.remove(i);
        removed++;
      }
    }
    updatePlaces();
    return removed;
  }

  int pages(int size) {
    return members.size() / size;
  }

  /** One page of the printed directory. The first page has number 1. */
  List<String> page(int number, int size) {
    if (number < 1 || number > pages(size)) return List.of();
    List<String> names = members.stream().map(member -> member.name).sorted().toList();
    int from = (number - 1) * size;
    return names.subList(from, Math.min(from + size, names.size()));
  }

  private Member memberWith(String email) {
    Integer place = places.get(email);
    return place == null ? null : members.get(place);
  }

  private void updatePlaces() {
    places.clear();
    for (int i = 0; i < members.size(); i++) places.put(members.get(i).email, i);
  }
}
