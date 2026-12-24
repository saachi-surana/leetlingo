// C++ side of the runner's protocol. See Harness.java for the format.
//
// C++ cannot look up a method by name while running, so the runner writes a
// small driver per class (lib/languages.mjs) that names every call in the tests:
//
//   table.method<'s', 'i'>("credit", OA_CALL(credit));
//
// 's' text, 'i' number, 'b' bool, 'l' list, 'n' null. If the class has no such
// method the entry stays empty and the call is answered with M, not with a
// compile error.

#pragma once

#include <algorithm>
#include <array>
#include <climits>
#include <cmath>
#include <concepts>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <deque>
#include <exception>
#include <functional>
#include <iostream>
#include <iterator>
#include <limits>
#include <list>
#include <map>
#include <memory>
#include <numeric>
#include <optional>
#include <queue>
#include <set>
#include <sstream>
#include <stack>
#include <stdexcept>
#include <string>
#include <string_view>
#include <tuple>
#include <type_traits>
#include <typeinfo>
#include <unordered_map>
#include <unordered_set>
#include <utility>
#include <variant>
#include <vector>

#include <cxxabi.h>
#include <unistd.h>

namespace oa {

/** One argument as it was sent. */
struct Value {
  char kind = 'n';
  bool whole = true;
  long long number = 0;
  double decimal = 0;
  std::string text;
  std::vector<Value> items;
};

template <class P> struct IsVector : std::false_type {};
template <class E, class A> struct IsVector<std::vector<E, A>> : std::true_type {};
template <class P> struct IsOptional : std::false_type {};
template <class E> struct IsOptional<std::optional<E>> : std::true_type {};

/** Whether a parameter of type P can take an argument of this kind. */
template <char Kind, class P>
constexpr bool accepts =
    Kind == 's'   ? std::same_as<P, std::string> || std::same_as<P, std::string_view> || std::same_as<P, const char*>
    : Kind == 'i' ? std::is_arithmetic_v<P> && !std::same_as<P, bool> && !std::same_as<P, char>
    : Kind == 'b' ? std::same_as<P, bool>
    : Kind == 'l' ? IsVector<P>::value
                  : IsOptional<P>::value;

template <class P>
P convert(const Value& v) {
  if constexpr (IsOptional<P>::value) {
    if (v.kind == 'n') return std::nullopt;
    return convert<typename P::value_type>(v);
  } else if constexpr (IsVector<P>::value) {
    if (v.kind != 'l') throw std::invalid_argument("expected a list");
    P out;
    out.reserve(v.items.size());
    for (const Value& item : v.items) out.push_back(convert<typename P::value_type>(item));
    return out;
  } else if constexpr (std::same_as<P, bool>) {
    return v.number != 0;
  } else if constexpr (std::is_floating_point_v<P>) {
    return static_cast<P>(v.decimal);
  } else if constexpr (std::is_integral_v<P>) {
    if (!std::in_range<P>(v.number)) throw std::out_of_range("the argument " + std::to_string(v.number) + " does not fit the parameter's type");
    return static_cast<P>(v.number);
  } else if constexpr (std::same_as<P, const char*>) {
    return v.text.c_str();
  } else {
    return P(v.text);
  }
}

inline std::vector<std::shared_ptr<void>> converted; // lives until the call returns

/** Stands in for one argument and turns into whatever type the parameter has. */
template <char Kind>
struct Arg {
  const Value* value;

  template <class P>
    requires accepts<Kind, std::remove_cv_t<P>>
  operator P&() const {
    auto held = std::make_shared<std::remove_cv_t<P>>(convert<std::remove_cv_t<P>>(*value));
    converted.push_back(held);
    return *held;
  }
};

inline void writeText(std::string_view s, std::string& out) {
  out += '"';
  for (char c : s) {
    if (c == '"' || c == '\\') {
      out += '\\';
      out += c;
    } else if (static_cast<unsigned char>(c) < 32) {
      char code[8];
      std::snprintf(code, sizeof code, "\\u%04x", c);
      out += code;
    } else {
      out += c;
    }
  }
  out += '"';
}

struct Unreadable : std::runtime_error {
  using std::runtime_error::runtime_error;
};

/** Write a result as JSON. */
template <class R>
void write(const R& r, std::string& out) {
  if constexpr (std::same_as<R, bool>) {
    out += r ? "true" : "false";
  } else if constexpr (std::same_as<R, char>) {
    writeText(std::string_view(&r, 1), out);
  } else if constexpr (std::is_integral_v<R>) {
    out += std::to_string(r);
  } else if constexpr (std::is_floating_point_v<R>) {
    const double d = static_cast<double>(r);
    char digits[40];
    std::snprintf(digits, sizeof digits, "%.17g", d);
    if (std::isfinite(d)) out += digits;
    else writeText(digits, out);
  } else if constexpr (std::convertible_to<const R&, std::string_view>) {
    writeText(r, out);
  } else if constexpr (std::same_as<R, std::nullopt_t>) {
    out += "null";
  } else if constexpr (IsOptional<R>::value) {
    if (r) write(*r, out);
    else out += "null";
  } else if constexpr (requires { typename R::mapped_type; r.begin(); }) {
    out += '{';
    for (const char* sep = ""; const auto& [key, item] : r) {
      out += sep;
      std::string name;
      write(key, name);
      if (name.front() == '"') out += name;
      else writeText(name, out);
      out += ':';
      write(item, out);
      sep = ",";
    }
    out += '}';
  } else if constexpr (requires { typename R::value_type; r.begin(); r.end(); }) {
    out += '[';
    const char* sep = "";
    for (auto it = r.begin(); it != r.end(); ++it) {
      out += sep;
      write<typename R::value_type>(*it, out); // named, because vector<bool> hands out proxies
      sep = ",";
    }
    out += ']';
  } else {
    throw Unreadable("the tests cannot read this return type. Use bool, int, double, std::string, std::vector or std::optional");
  }
}

/** A call that exists only if the class can take it. */
#define OA_CALL(NAME) \
  [](auto& target, auto... args) -> decltype(auto) requires requires { target.NAME(args...); } { return target.NAME(args...); }

template <class T, class Args> struct Maker;
template <class T, char... Kinds>
struct Maker<T, std::integer_sequence<char, Kinds...>> {
  static constexpr bool possible = requires(Arg<Kinds>... a) { new T(a...); };
};

template <class T>
class Table {
 public:
  using Args = std::vector<Value>;

  template <char... Kinds>
  void constructor() {
    if constexpr (Maker<T, std::integer_sequence<char, Kinds...>>::possible) {
      makers_[key("", {Kinds...})] = [](const Args& args) -> std::unique_ptr<T> {
        // Without arguments there are no brackets on purpose: `new T()` can set
        // forgotten members to 0 and hide the mistake.
        if constexpr (sizeof...(Kinds) == 0) return std::unique_ptr<T>(new T);
        else return spread<Kinds...>(args, [](auto... a) { return std::unique_ptr<T>(new T(a...)); });
      };
    }
  }

  template <char... Kinds, class Call>
  void method(const char* name, Call) {
    if constexpr (std::invocable<Call, T&, Arg<Kinds>...>) {
      methods_[key(name, {Kinds...})] = [](T& target, const Args& args) -> std::string {
        return spread<Kinds...>(args, [&](auto... a) {
          std::string out;
          if constexpr (std::is_void_v<std::invoke_result_t<Call, T&, Arg<Kinds>...>>) {
            Call{}(target, a...);
            out = "null";
          } else {
            decltype(auto) result = Call{}(target, a...);
            write<std::remove_cvref_t<decltype(result)>>(result, out);
          }
          return out;
        });
      };
    }
  }

  std::string create(const std::string& name, const Args& args) {
    target_.reset();
    const auto make = makers_.find(key("", kinds(args)));
    if (make == makers_.end()) return "M\ta public constructor " + signature(name, args);
    target_ = make->second(args);
    return "V\tnull";
  }

  std::string call(const std::string& name, const Args& args) {
    const auto method = methods_.find(key(name, kinds(args)));
    if (method == methods_.end()) return "M\ta public method " + signature(name, args);
    return "V\t" + method->second(*target_, args);
  }

 private:
  // Plain function pointers: std::function would double the compile time.
  std::map<std::string, std::unique_ptr<T> (*)(const Args&)> makers_;
  std::map<std::string, std::string (*)(T&, const Args&)> methods_;
  std::unique_ptr<T> target_;

  static std::string key(const std::string& name, const std::string& kinds) { return name + "/" + kinds; }

  static std::string kinds(const Args& args) {
    std::string out;
    for (const Value& v : args) out += v.kind;
    return out;
  }

  static std::string signature(const std::string& name, const Args& args) {
    std::string out = name + "(";
    for (const char* sep = ""; const Value& v : args) {
      out += sep;
      out += type(v);
      sep = ", ";
    }
    return out + ")";
  }

  static std::string type(const Value& v) {
    switch (v.kind) {
      case 's': return "std::string";
      case 'i': return v.whole ? "int" : "double";
      case 'b': return "bool";
      case 'l': return v.items.empty() ? "std::vector" : "std::vector<" + type(v.items.front()) + ">";
      default: return "std::optional";
    }
  }

  template <char... Kinds, class F>
  static auto spread(const Args& args, F f) {
    return [&]<std::size_t... I>(std::index_sequence<I...>) { return f(Arg<Kinds>{&args[I]}...); }(std::make_index_sequence<sizeof...(Kinds)>{});
  }
};

inline Value read(const std::vector<std::string>& parts, std::size_t& at) {
  const std::string& p = parts.at(at++);
  Value v;
  v.kind = p[0];
  if (v.kind == 'n') return v;
  const std::string rest = p.substr(2);
  switch (v.kind) {
    case 'b':
      v.number = rest == "true";
      break;
    case 'i':
      v.number = std::stoll(rest);
      v.decimal = std::stod(rest);
      break;
    case 'd':
      v.kind = 'i';
      v.whole = false;
      v.decimal = std::stod(rest);
      v.number = static_cast<long long>(v.decimal);
      break;
    case 's':
      for (std::size_t i = 0; i < rest.size(); i++) {
        if (rest[i] != '\\') {
          v.text += rest[i];
          continue;
        }
        const char c = rest[++i];
        v.text += c == 't' ? '\t' : c == 'n' ? '\n' : c;
      }
      break;
    default:
      for (long long n = std::stoll(rest); n > 0; n--) v.items.push_back(read(parts, at));
  }
  return v;
}

inline std::string describe(const std::exception& e) {
  int status = 0;
  char* name = abi::__cxa_demangle(typeid(e).name(), nullptr, nullptr, &status);
  std::string out = std::string(status == 0 ? name : "exception") + ": " + e.what();
  std::free(name);
  for (std::size_t at; (at = out.find("std::__1::")) != std::string::npos;) out.replace(at, 10, "std::");
  std::replace_if(out.begin(), out.end(), [](char c) { return c == '\t' || c == '\r' || c == '\n'; }, ' ');
  return out;
}

template <class T>
constexpr bool defined = requires { sizeof(T); };

/** Answer requests until the runner closes the pipe. */
template <class T, class Fill>
int serve(const char* className, Fill fill) {
  std::FILE* out = fdopen(dup(1), "w");
  dup2(2, 1); // the learner's own printing must not mix with replies
  std::cout << std::unitbuf;
  auto reply = [&](const std::string& line) {
    std::fprintf(out, "%s\n", line.c_str());
    std::fflush(out);
  };
  reply("R"); // ready: the runner starts timing calls from here
  std::string line;
  if constexpr (!defined<T>) {
    while (std::getline(std::cin, line)) reply(std::string("M\ta class called ") + className);
  } else {
    Table<T> table;
    fill(table);
    while (std::getline(std::cin, line)) {
      std::vector<std::string> parts;
      std::size_t start = 0;
      for (std::size_t tab; (tab = line.find('\t', start)) != std::string::npos; start = tab + 1) parts.push_back(line.substr(start, tab - start));
      parts.push_back(line.substr(start));
      std::vector<Value> args;
      std::size_t at = 3;
      for (int n = std::stoi(parts[2]); n > 0; n--) args.push_back(read(parts, at));
      try {
        reply(parts[0] == "NEW" ? table.create(parts[1], args) : table.call(parts[1], args));
      } catch (const Unreadable& e) {
        reply(std::string("E\t") + e.what());
      } catch (const std::exception& e) {
        reply("E\t" + describe(e));
      } catch (const std::string& e) {
        reply("E\t" + describe(std::runtime_error(e)));
      } catch (const char* e) {
        reply("E\t" + describe(std::runtime_error(e)));
      } catch (...) {
        reply("E\tsomething that is not a std::exception");
      }
      converted.clear();
    }
  }
  std::fflush(out);
  _Exit(0);
}

} // namespace oa
