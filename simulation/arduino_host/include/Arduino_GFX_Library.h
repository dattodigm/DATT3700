#pragma once
#include "Arduino.h"

// The eye is not drawn. Pushing one canvas to the display does take time on the
// real board (SPI at 40 MHz), and the petals wait for it, so flush() keeps that
// delay.
class Arduino_DataBus {};
class Arduino_ESP32SPI : public Arduino_DataBus {
 public:
  Arduino_ESP32SPI(int, int, int, int, int) {}
};
class Arduino_GFX {
 public:
  virtual ~Arduino_GFX() {}
  bool begin(int32_t = 0) { return true; }
  void setRotation(int) {}
  void fillScreen(uint16_t) {}
  void drawPixel(int, int, uint16_t) {}
  void drawLine(int, int, int, int, uint16_t) {}
  void drawFastHLine(int, int, int, uint16_t) {}
  void drawFastVLine(int, int, int, uint16_t) {}
  void drawCircle(int, int, int, uint16_t) {}
  void fillCircle(int, int, int, uint16_t) {}
  void drawEllipse(int, int, int, int, uint16_t) {}
  void fillEllipse(int, int, int, int, uint16_t) {}
  void fillRect(int, int, int, int, uint16_t) {}
  void fillRoundRect(int, int, int, int, int, uint16_t) {}
  void drawRect(int, int, int, int, uint16_t) {}
  void fillTriangle(int, int, int, int, int, int, uint16_t) {}
  void drawArc(int, int, int, int, float, float, uint16_t) {}
  void fillArc(int, int, int, int, float, float, uint16_t) {}
};
class Arduino_GC9A01 : public Arduino_GFX {
 public:
  Arduino_GC9A01(Arduino_DataBus*, int, int = 0, bool = false) {}
};
class Arduino_Canvas : public Arduino_GFX {
 public:
  Arduino_Canvas(int w, int h, Arduino_GFX*, int = 0, int = 0) : bits_((uint64_t)w * h * 16) {}
  void flush() { host::now_us += bits_ / 40; }  // 40 Mbit/s

 private:
  uint64_t bits_;
};
