#include <sstream>
#include <string>

class Task2 {
 public:
  std::string shorten(const std::string& text) {
    std::istringstream words(text);
    std::string out;
    for (std::string w; words >> w;) {
      if (!out.empty()) out += ' ';
      // front() is a char. Adding it to a number would add its character code,
      // so build the text step by step with +=.
      if (w.size() > 3) {
        out += w.front();
        out += std::to_string(w.size() - 2);
        out += w.back();
      } else {
        out += w;
      }
    }
    return out;
  }
};
