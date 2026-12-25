import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * A small JSON reader and writer, so you do not need a library.
 * Objects become Map, arrays List, numbers Long or Double, plus String, Boolean and null.
 */
class Json {
  private final String text;
  private int at;

  private Json(String text) {
    this.text = text;
  }

  static Object parse(String text) {
    Json j = new Json(text);
    Object value = j.value();
    j.space();
    if (j.at < text.length()) throw j.error();
    return value;
  }

  @SuppressWarnings("unchecked")
  static Map<String, Object> object(String text) {
    return (Map<String, Object>) parse(text);
  }

  static String write(Object v) {
    if (v == null || v instanceof Boolean || v instanceof Number) return String.valueOf(v);
    if (v instanceof Map<?, ?> m) {
      List<String> parts = new ArrayList<>();
      m.forEach((k, x) -> parts.add(write(String.valueOf(k)) + ":" + write(x)));
      return "{" + String.join(",", parts) + "}";
    }
    if (v instanceof List<?> l) return "[" + String.join(",", l.stream().map(Json::write).toList()) + "]";
    StringBuilder sb = new StringBuilder("\"");
    for (char c : v.toString().toCharArray()) {
      if (c == '"' || c == '\\') sb.append('\\').append(c);
      else if (c < 32) sb.append(String.format("\\u%04x", (int) c));
      else sb.append(c);
    }
    return sb.append('"').toString();
  }

  private Object value() {
    space();
    switch (peek()) {
      case '{': {
        Map<String, Object> m = new LinkedHashMap<>();
        at++;
        space();
        if (take('}')) return m;
        do {
          space();
          String key = string();
          space();
          if (!take(':')) throw error();
          m.put(key, value());
          space();
        } while (take(','));
        if (!take('}')) throw error();
        return m;
      }
      case '[': {
        List<Object> l = new ArrayList<>();
        at++;
        space();
        if (take(']')) return l;
        do {
          l.add(value());
          space();
        } while (take(','));
        if (!take(']')) throw error();
        return l;
      }
      case '"':
        return string();
      default:
        int start = at;
        while (at < text.length() && "+-.0123456789abcdefghijklmnopqrstuvwxyzE".indexOf(text.charAt(at)) >= 0) at++;
        String word = text.substring(start, at);
        switch (word) {
          case "true": return true;
          case "false": return false;
          case "null": return null;
          default:
            try {
              if (word.matches("-?\\d+")) return Long.valueOf(word);
              return Double.valueOf(word);
            } catch (NumberFormatException e) {
              throw error();
            }
        }
    }
  }

  private String string() {
    if (!take('"')) throw error();
    StringBuilder sb = new StringBuilder();
    while (peek() != '"') {
      char c = text.charAt(at++);
      if (c != '\\') {
        sb.append(c);
        continue;
      }
      char e = text.charAt(at++);
      switch (e) {
        case 'n': sb.append('\n'); break;
        case 't': sb.append('\t'); break;
        case 'r': sb.append('\r'); break;
        case 'b': sb.append('\b'); break;
        case 'f': sb.append('\f'); break;
        case 'u':
          sb.append((char) Integer.parseInt(text.substring(at, at + 4), 16));
          at += 4;
          break;
        default: sb.append(e);
      }
    }
    at++;
    return sb.toString();
  }

  private char peek() {
    if (at >= text.length()) throw error();
    return text.charAt(at);
  }

  private boolean take(char c) {
    if (at < text.length() && text.charAt(at) == c) {
      at++;
      return true;
    }
    return false;
  }

  private void space() {
    while (at < text.length() && Character.isWhitespace(text.charAt(at))) at++;
  }

  private IllegalArgumentException error() {
    return new IllegalArgumentException("bad JSON at position " + at);
  }
}
