import java.util.*;

class Task4 {
  private int[] parent;

  List<Integer> teamSizes(int people, List<List<Integer>> events) {
    parent = new int[people];
    int[] size = new int[people];
    for (int i = 0; i < people; i++) {
      parent[i] = i;
      size[i] = 1;
    }
    List<Integer> answers = new ArrayList<>();
    for (List<Integer> e : events) {
      int a = find(e.get(1));
      if (e.get(0) == 2) {
        answers.add(size[a]);
        continue;
      }
      int b = find(e.get(2));
      if (a == b) continue;
      if (size[a] < size[b]) {
        int t = a;
        a = b;
        b = t;
      }
      parent[b] = a; // the smaller tree goes under the larger
      size[a] += size[b];
    }
    return answers;
  }

  private int find(int x) {
    while (parent[x] != x) x = parent[x] = parent[parent[x]];
    return x;
  }
}
