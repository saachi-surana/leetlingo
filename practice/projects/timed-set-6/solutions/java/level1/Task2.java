import java.util.*;

class Task2 {
  Integer run(List<String> program) {
    Deque<Integer> stack = new ArrayDeque<>();
    for (String line : program) {
      String[] parts = line.split(" ");
      int needs = switch (parts[0]) {
        case "PUSH" -> 0;
        case "POP", "DUP" -> 1;
        default -> 2;
      };
      if (stack.size() < needs) return null;
      switch (parts[0]) {
        case "PUSH" -> stack.push(Integer.parseInt(parts[1]));
        case "POP" -> stack.pop();
        case "DUP" -> stack.push(stack.peek());
        default -> {
          int top = stack.pop(), below = stack.pop();
          switch (parts[0]) {
            case "SWAP" -> {
              stack.push(top);
              stack.push(below);
            }
            case "ADD" -> stack.push(below + top);
            case "SUB" -> stack.push(below - top);
            case "MUL" -> stack.push(below * top);
          }
        }
      }
    }
    return stack.peek();
  }
}
