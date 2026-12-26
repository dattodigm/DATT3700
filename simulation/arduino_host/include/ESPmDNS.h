#pragma once
#include "Arduino.h"

class HostMDNS {
 public:
  bool begin(const char*) { return true; }
  void addService(const char*, const char*, int) {}
  void addServiceTxt(const char*, const char*, const char*, const char*) {}
};
extern HostMDNS MDNS;
