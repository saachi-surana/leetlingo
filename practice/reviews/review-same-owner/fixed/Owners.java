/** Compares document owners. */
class Owners {
  static boolean same(String ownerA, String ownerB) {
    if (ownerA == null || ownerB == null) return false;
    return ownerA.equals(ownerB);
  }
}
