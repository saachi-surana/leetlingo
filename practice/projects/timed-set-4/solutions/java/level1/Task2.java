class Task2 {
  String encode(String text, String key) {
    StringBuilder out = new StringBuilder();
    int used = 0;
    for (char ch : text.toCharArray()) {
      char base = ch >= 'a' && ch <= 'z' ? 'a' : ch >= 'A' && ch <= 'Z' ? 'A' : 0;
      if (base == 0) {
        out.append(ch);
      } else {
        int shift = key.charAt(used++ % key.length()) - 'a';
        out.append((char) (base + (ch - base + shift) % 26));
      }
    }
    return out.toString();
  }
}
