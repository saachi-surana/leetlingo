class Task2 {
  String shorten(String text) {
    String[] words = text.split(" ");
    for (int i = 0; i < words.length; i++) {
      String w = words[i];
      if (w.length() > 3) words[i] = "" + w.charAt(0) + (w.length() - 2) + w.charAt(w.length() - 1);
    }
    return String.join(" ", words);
  }
}
