// Just enough of the Arduino-ESP32 API to run the installation's sketches as
// ordinary programs on a computer. Time is virtual: millis() only moves when
// the runner or delay() moves it, so a one-minute visit replays in a few
// milliseconds and always gives the same result.
#pragma once

#include <math.h>
#include <stdarg.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include <algorithm>
#include <string>

using std::max;
using std::min;

#define HIGH 1
#define LOW 0
#define OUTPUT 1
#define INPUT 0
#define INPUT_PULLUP 2
#ifndef PI
#define PI 3.1415926535897932384626433832795
#endif
#define F(x) x
#define constrain(v, lo, hi) ((v) < (lo) ? (lo) : ((v) > (hi) ? (hi) : (v)))

typedef uint8_t byte;
typedef bool boolean;

namespace host {
extern uint64_t now_us;                       // virtual clock
void log(const char* channel, double value);  // one line of the actuator trace, only when the value changes
}  // namespace host

inline unsigned long millis() { return (unsigned long)(host::now_us / 1000); }
inline unsigned long micros() { return (unsigned long)host::now_us; }
inline void delay(unsigned long ms) { host::now_us += (uint64_t)ms * 1000; }
inline void delayMicroseconds(unsigned int us) { host::now_us += us; }
inline void yield() {}

long random(long upper);
long random(long lower, long upper);
void randomSeed(unsigned long seed);
uint32_t esp_random();

inline void pinMode(int, int) {}
void digitalWrite(int pin, int value);
void analogWrite(int pin, int value);
int digitalRead(int pin);
bool ledcAttach(int pin, int freq, int resolution);
bool ledcWrite(int pin, uint32_t duty);

class String : public std::string {
 public:
  String() {}
  String(const char* s) : std::string(s ? s : "") {}
  String(const std::string& s) : std::string(s) {}
  explicit String(int v) : std::string(std::to_string(v)) {}
  void trim() {
    size_t a = find_first_not_of(" \t\r\n"), b = find_last_not_of(" \t\r\n");
    *this = (a == npos) ? String() : String(substr(a, b - a + 1));
  }
  bool startsWith(const char* p) const { return rfind(p, 0) == 0; }
  bool endsWith(const char* p) const {
    size_t n = strlen(p);
    return size() >= n && compare(size() - n, n, p) == 0;
  }
  bool equals(const char* p) const { return *this == p; }
  int indexOf(char c) const {
    size_t i = find(c);
    return i == npos ? -1 : (int)i;
  }
  String substring(size_t a) const { return a >= size() ? String() : String(substr(a)); }
  String substring(size_t a, size_t b) const { return a >= size() ? String() : String(substr(a, b - a)); }
  long toInt() const { return atol(c_str()); }
  float toFloat() const { return (float)atof(c_str()); }
};
inline bool operator==(const String& a, const char* b) { return static_cast<const std::string&>(a) == b; }

class IPAddress {
 public:
  IPAddress(uint8_t a = 127, uint8_t b = 0, uint8_t c = 0, uint8_t d = 1) : o_{a, b, c, d} {}
  uint8_t operator[](int i) const { return o_[i]; }
  String toString() const { return String("127.0.0.1"); }

 private:
  uint8_t o_[4];
};

// The sketches print a lot. The runner shows it only with HOST_SERIAL=1.
class HostSerial {
 public:
  void begin(long) {}
  void setTimeout(long) {}
  int available() { return 0; }
  String readStringUntil(char) { return String(); }
  int printf(const char* fmt, ...);
  void print(const char* s) { put(s); }
  void print(const String& s) { put(s.c_str()); }
  void print(int v) { put(std::to_string(v).c_str()); }
  void print(const IPAddress& ip) { print(ip.toString()); }
  void println() { put("\n"); }
  template <typename T>
  void println(const T& v) {
    print(v);
    put("\n");
  }

 private:
  void put(const char* s);
};
extern HostSerial Serial;
