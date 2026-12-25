Encode a text by shifting each letter forward in the alphabet by the position of the matching key letter (`a` is 0, `b` is 1, up to 25), wrapping from z to a. The key repeats, and only moves on when a letter is encoded. Keep the case of each letter, and copy anything that is not a letter from A to Z unchanged.

The key is one or more lowercase letters.

Example: `"Hi, Zed"` with key `"bc"` gives `"Ik, Age"`.

```java
String encode(String text, String key)
```

```python
def encode(text: str, key: str) -> str
```
