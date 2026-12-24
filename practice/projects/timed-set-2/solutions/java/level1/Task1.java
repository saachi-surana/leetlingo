import java.util.*;

class Task1 {
  List<Integer> change(int price, int paid) {
    List<Integer> out = new ArrayList<>();
    if (paid < price) return out;
    int left = paid - price;
    for (int coin : new int[] {50, 20, 10, 5, 1}) {
      out.add(left / coin);
      left %= coin;
    }
    return out;
  }
}
