#pragma once
#include <vector>

#include "Arduino.h"

// Receives the recorded packets. Packets wait in a queue of limited length, as
// they do in lwIP; when a sketch blocks in delay() the queue fills up and later
// packets are lost.
class WiFiUDP {
 public:
  uint8_t begin(int) { return 1; }
  int parsePacket();
  int read();
  IPAddress remoteIP() { return IPAddress(); }
  int remotePort() { return 9000; }
  int beginPacket(IPAddress, int) { return 1; }
  int endPacket() { return 1; }
  size_t write(uint8_t) { return 1; }

 private:
  std::vector<uint8_t> packet_;
  size_t pos_ = 0;
};
