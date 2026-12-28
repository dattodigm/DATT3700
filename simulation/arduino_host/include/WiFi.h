#pragma once
#include "Arduino.h"

enum wl_status_t { WL_IDLE_STATUS = 0, WL_CONNECTED = 3, WL_DISCONNECTED = 6 };
enum { WIFI_STA = 1, WIFI_AP = 2, WIFI_AP_STA = 3 };

struct esp_ip4_addr_host {
  uint32_t addr;
};
struct ip_event_ap_staipassigned_t {
  esp_ip4_addr_host ip;
  uint8_t mac[6];
};
struct WiFiEventInfo_t {
  struct {
    uint8_t mac[6];
  } wifi_ap_staconnected, wifi_ap_stadisconnected;
  ip_event_ap_staipassigned_t wifi_ap_staipassigned;
};
enum WiFiEvent_t {
  ARDUINO_EVENT_WIFI_AP_STACONNECTED,
  ARDUINO_EVENT_WIFI_AP_STAIPASSIGNED,
  ARDUINO_EVENT_WIFI_AP_STADISCONNECTED
};

// Always connected: the replay is about behaviour, not about losing the network.
class HostWiFi {
 public:
  void mode(int) {}
  void setSleep(bool) {}
  void setAutoReconnect(bool) {}
  void persistent(bool) {}
  void begin(const char*, const char* = nullptr) {}
  wl_status_t status() { return WL_CONNECTED; }
  IPAddress localIP() { return IPAddress(); }
  void macAddress(uint8_t* mac) { memset(mac, 0, 6); }
  bool softAP(const char*, const char* = nullptr) { return true; }
  IPAddress softAPIP() { return IPAddress(); }
  int softAPgetStationNum() { return 0; }
  int RSSI() { return -40; }
  template <typename T>
  void onEvent(T) {}
};
extern HostWiFi WiFi;
