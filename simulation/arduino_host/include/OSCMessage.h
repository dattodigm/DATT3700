#pragma once
#include <string>
#include <vector>

#include "Arduino.h"

// Reads the bytes python-osc wrote. Same calls and same type checks as the
// CNMAT OSC library the sketches use.
class OSCMessage {
 public:
  OSCMessage(const char* address = "") : address_(address) {}
  void fill(uint8_t b) {
    raw_.push_back(b);
    parsed_ = false;
  }
  bool hasError() {
    parse();
    return error_;
  }
  bool route(const char* pattern, void (*callback)(OSCMessage&, int));
  bool isInt(int i) { return tag(i) == 'i'; }
  bool isFloat(int i) { return tag(i) == 'f'; }
  bool isString(int i) { return tag(i) == 's'; }
  int32_t getInt(int i) { return isInt(i) ? args_[i].i : 0; }
  float getFloat(int i) { return isFloat(i) ? args_[i].f : 0.0f; }
  int getString(int i, char* out, int size);
  template <typename T>
  OSCMessage& add(T) {
    return *this;
  }
  template <typename T>
  void send(T&) {}
  void empty() {}

 private:
  struct Arg {
    char tag;
    int32_t i;
    float f;
    std::string s;
  };
  char tag(int i) {
    parse();
    return i >= 0 && i < (int)args_.size() ? args_[i].tag : 0;
  }
  void parse();

  std::vector<uint8_t> raw_;
  std::vector<Arg> args_;
  std::string address_;
  bool parsed_ = true;
  bool error_ = false;
};
