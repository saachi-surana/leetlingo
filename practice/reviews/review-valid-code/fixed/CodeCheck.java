/** Validates voucher codes. */
class CodeCheck {
  static boolean isValid(String code) {
    for (char c : code.toCharArray()) {
      boolean ok = (c >= '0' && c <= '9') || (c >= 'A' && c <= 'Z');
      if (!ok) return false;
    }
    return !code.isEmpty();
  }
}
