#pragma once
#include "Arduino.h"

struct ESP32PWM {
  static void allocateTimer(int) {}
};

class Servo {
 public:
  void setPeriodHertz(int) {}
  int attach(int pin, int, int) {
    pin_ = pin;
    return 1;
  }
  void write(int degrees) {
    char name[16];
    snprintf(name, sizeof(name), "servo%d", pin_);
    host::log(name, degrees);
  }

 private:
  int pin_ = -1;
};
