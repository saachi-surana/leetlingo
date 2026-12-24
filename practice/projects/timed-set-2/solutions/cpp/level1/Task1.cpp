#include <vector>

class Task1 {
 public:
  std::vector<int> change(int price, int paid) {
    std::vector<int> out;
    if (paid < price) return out;
    int left = paid - price;
    for (const int coin : {50, 20, 10, 5, 1}) {
      out.push_back(left / coin);
      left %= coin;
    }
    return out;
  }
};
