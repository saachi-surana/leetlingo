import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.PrintStream;
import java.lang.reflect.Array;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Runs calls against the learner's class. The runner sends one request per line
 * and reads one reply per line, so it can compare values and spot a hang.
 *
 * NEW class argc args... | CALL method argc args...
 * Arguments are tab separated: n, b:true, i:12, d:1.5, s:text, l:count items...
 */
public class Harness {
  private static String[] parts;
  private static int at;

  public static void main(String[] argv) throws Exception {
    PrintStream out = new PrintStream(System.out, true, StandardCharsets.UTF_8);
    System.setOut(System.err); // the learner's own printing must not mix with replies
    BufferedReader in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
    out.println("R"); // ready: the runner starts timing calls from here
    Object target = null;
    Class<?> type = null;
    for (String line; (line = in.readLine()) != null; ) {
      parts = line.split("\t", -1);
      at = 3;
      List<Object> args = new ArrayList<>();
      for (int i = Integer.parseInt(parts[2]); i > 0; i--) args.add(read());
      try {
        if (parts[0].equals("NEW")) {
          type = Class.forName(parts[1]);
          target = null;
          for (var c : type.getDeclaredConstructors()) {
            if (c.getParameterCount() == args.size()) {
              c.setAccessible(true);
              target = c.newInstance(convert(args, c.getGenericParameterTypes(), c.getParameterTypes()));
            }
          }
          if (target == null) out.println("M\tconstructor " + parts[1] + " with " + args.size() + " parameter(s)");
          else out.println("V\tnull");
        } else {
          Method found = null;
          for (Method m : type.getDeclaredMethods()) {
            if (!m.getName().equals(parts[1]) || !accepts(m, args)) continue;
            // A private helper may share the name; the visible method wins.
            if (found == null || Modifier.isPrivate(found.getModifiers())) found = m;
          }
          if (found == null) {
            out.println("M\t" + parts[1] + " with " + args.size() + " parameter(s)");
            continue;
          }
          found.setAccessible(true);
          Object receiver = Modifier.isStatic(found.getModifiers()) ? null : target;
          Object result = found.invoke(receiver, convert(args, found.getGenericParameterTypes(), found.getParameterTypes()));
          StringBuilder sb = new StringBuilder();
          write(result, sb);
          out.println("V\t" + sb);
        }
      } catch (InvocationTargetException e) {
        out.println("E\t" + describe(e.getCause()));
      } catch (IllegalArgumentException | ClassNotFoundException e) {
        out.println("E\t" + describe(e));
      }
    }
  }

  private static boolean accepts(Method m, List<Object> args) {
    Class<?>[] types = m.getParameterTypes();
    if (types.length != args.size()) return false;
    for (int i = 0; i < types.length; i++) {
      Object a = args.get(i);
      if (a instanceof String && !types[i].isAssignableFrom(String.class)) return false;
      if (a instanceof List && !types[i].isArray() && !types[i].isAssignableFrom(List.class)) return false;
      if (a instanceof Number && !types[i].isPrimitive() && !types[i].isAssignableFrom(Integer.class) && !Number.class.isAssignableFrom(types[i])) return false;
    }
    return true;
  }

  private static String describe(Throwable t) {
    StringBuilder sb = new StringBuilder(t.toString());
    for (StackTraceElement f : t.getStackTrace()) {
      if (!f.getClassName().startsWith("java.") && !f.getClassName().equals("Harness")) {
        sb.append(" at ").append(f.getFileName()).append(":").append(f.getLineNumber());
        break;
      }
    }
    return sb.toString().replaceAll("[\\t\\r\\n]+", " ");
  }

  private static Object read() {
    String p = parts[at++];
    if (p.equals("n")) return null;
    String v = p.substring(2);
    switch (p.charAt(0)) {
      case 'b': return Boolean.valueOf(v);
      case 'i': return Long.valueOf(v);
      case 'd': return Double.valueOf(v);
      case 's': return v.replace("\\t", "\t").replace("\\n", "\n").replace("\\\\", "\\");
      default:
        List<Object> list = new ArrayList<>();
        for (int i = Integer.parseInt(v); i > 0; i--) list.add(read());
        return list;
    }
  }

  private static Object[] convert(List<Object> args, java.lang.reflect.Type[] generic, Class<?>[] types) {
    Object[] out = new Object[args.size()];
    for (int i = 0; i < out.length; i++) out[i] = convert(args.get(i), generic[i], types[i]);
    return out;
  }

  private static Object convert(Object v, java.lang.reflect.Type generic, Class<?> type) {
    if (v == null) return null;
    if (v instanceof Number n) {
      if (type == int.class || type == Integer.class) return Math.toIntExact(n.longValue());
      if (type == double.class || type == Double.class) return n.doubleValue();
      return v;
    }
    if (v instanceof List<?> list) {
      if (type.isArray()) {
        Object arr = Array.newInstance(type.getComponentType(), list.size());
        for (int i = 0; i < list.size(); i++) Array.set(arr, i, convert(list.get(i), type.getComponentType(), type.getComponentType()));
        return arr;
      }
      // A List parameter: use its element type so List<Integer> holds Integers.
      java.lang.reflect.Type item = generic instanceof java.lang.reflect.ParameterizedType p ? p.getActualTypeArguments()[0] : Object.class;
      Class<?> raw = item instanceof Class<?> c ? c : item instanceof java.lang.reflect.ParameterizedType p ? (Class<?>) p.getRawType() : Object.class;
      List<Object> out = new ArrayList<>();
      for (Object o : list) out.add(convert(o, item, raw));
      return out;
    }
    return v;
  }

  private static void write(Object v, StringBuilder sb) {
    if (v instanceof Optional<?> o) v = o.orElse(null);
    if (v == null || v instanceof Boolean || v instanceof Number) {
      sb.append(v);
    } else if (v instanceof Collection<?> || v.getClass().isArray()) {
      sb.append('[');
      int n = v instanceof Collection<?> c ? c.size() : Array.getLength(v);
      Object[] items = v instanceof Collection<?> c ? c.toArray() : null;
      for (int i = 0; i < n; i++) {
        if (i > 0) sb.append(',');
        write(items != null ? items[i] : Array.get(v, i), sb);
      }
      sb.append(']');
    } else if (v instanceof Map<?, ?> m) {
      sb.append('{');
      String sep = "";
      for (Map.Entry<?, ?> e : m.entrySet()) {
        sb.append(sep);
        write(String.valueOf(e.getKey()), sb);
        sb.append(':');
        write(e.getValue(), sb);
        sep = ",";
      }
      sb.append('}');
    } else {
      sb.append('"');
      for (char ch : v.toString().toCharArray()) {
        if (ch == '"' || ch == '\\') sb.append('\\').append(ch);
        else if (ch < 32 || ch > 126) sb.append(String.format("\\u%04x", (int) ch));
        else sb.append(ch);
      }
      sb.append('"');
    }
  }
}
