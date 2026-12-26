// Runs one sketch against a recorded list of OSC packets.
//
//   node <packets.txt> <end_ms> <trace.csv> [udp_queue]
//
// packets.txt: one packet per line, "<arrival_ms> <hex bytes>", in time order.
// trace.csv:   one line per change of an output, "<ms>,<channel>,<value>".
#include <deque>
#include <fstream>
#include <iostream>
#include <map>
#include <random>
#include <sstream>
#include <vector>

#include "Arduino.h"
#include "ESPmDNS.h"
#include "OSCMessage.h"
#include "WiFi.h"
#include "WiFiUdp.h"

void setup();
void loop();

HostSerial Serial;
HostWiFi WiFi;
HostMDNS MDNS;

namespace {

struct Packet {
  double ms;
  std::vector<uint8_t> bytes;
};

std::vector<Packet> packets;
size_t next_packet = 0;
std::deque<size_t> queue_;
size_t queue_limit = 6;
uint64_t start_us = 0;
bool started = false;
std::map<std::string, double> last_value;
std::map<int, int> pin_value;
std::ofstream trace;
std::mt19937 rng(3700);
bool serial_on = false;

double visit_ms() { return ((double)host::now_us - (double)start_us) / 1000.0; }

}  // namespace

namespace host {
uint64_t now_us = 0;

void log(const char* channel, double value) {
  auto it = last_value.find(channel);
  if (it != last_value.end() && it->second == value) return;
  last_value[channel] = value;
  double t = started ? visit_ms() : 0.0;
  trace << t << ',' << channel << ',' << value << '\n';
}
}  // namespace host

long random(long upper) { return upper <= 0 ? 0 : (long)(rng() % (unsigned long)upper); }
long random(long lower, long upper) { return upper <= lower ? lower : lower + random(upper - lower); }
void randomSeed(unsigned long) {}  // keep replays repeatable
uint32_t esp_random() { return rng(); }

static void log_pin(const char* kind, int pin, int value) {
  char name[16];
  snprintf(name, sizeof(name), "%s%d", kind, pin);
  pin_value[pin] = value;
  host::log(name, value);
}
void digitalWrite(int pin, int value) { log_pin("pin", pin, value); }
void analogWrite(int pin, int value) { log_pin("pwm", pin, value); }
int digitalRead(int pin) { return pin_value[pin]; }
bool ledcAttach(int, int, int) { return true; }
bool ledcWrite(int pin, uint32_t duty) {
  log_pin("pwm", pin, (int)duty);
  return true;
}

int HostSerial::printf(const char* fmt, ...) {
  if (!serial_on) return 0;
  va_list args;
  va_start(args, fmt);
  int n = vfprintf(stderr, fmt, args);
  va_end(args);
  return n;
}
void HostSerial::put(const char* s) {
  if (serial_on) fputs(s, stderr);
}

int WiFiUDP::parsePacket() {
  while (next_packet < packets.size() && packets[next_packet].ms <= visit_ms()) {
    if (queue_.size() < queue_limit) {
      queue_.push_back(next_packet);
    } else {
      trace << packets[next_packet].ms << ",udp_dropped," << next_packet << '\n';
    }
    next_packet++;
  }
  if (!started || queue_.empty()) return 0;
  size_t i = queue_.front();
  queue_.pop_front();
  packet_ = packets[i].bytes;
  pos_ = 0;
  trace << visit_ms() << ",udp_read," << i << '\n';
  return (int)packet_.size();
}
int WiFiUDP::read() { return pos_ < packet_.size() ? packet_[pos_++] : -1; }

static std::string osc_string(const std::vector<uint8_t>& d, size_t& at) {
  size_t end = at;
  while (end < d.size() && d[end]) end++;
  std::string s(d.begin() + at, d.begin() + end);
  at = (end + 4) & ~(size_t)3;
  return s;
}

void OSCMessage::parse() {
  if (parsed_) return;
  parsed_ = true;
  args_.clear();
  size_t at = 0;
  address_ = osc_string(raw_, at);
  error_ = address_.empty() || address_[0] != '/' || at >= raw_.size();
  if (error_) return;
  std::string tags = osc_string(raw_, at);
  for (size_t k = 1; k < tags.size(); k++) {
    Arg a{tags[k], 0, 0.0f, ""};
    if (a.tag == 'i' || a.tag == 'f') {
      if (at + 4 > raw_.size()) {
        error_ = true;
        return;
      }
      uint32_t v = (uint32_t)raw_[at] << 24 | (uint32_t)raw_[at + 1] << 16 | (uint32_t)raw_[at + 2] << 8 | raw_[at + 3];
      at += 4;
      if (a.tag == 'i') a.i = (int32_t)v;
      if (a.tag == 'f') memcpy(&a.f, &v, 4);
    } else if (a.tag == 's') {
      a.s = osc_string(raw_, at);
    }
    args_.push_back(a);
  }
}

bool OSCMessage::route(const char* pattern, void (*callback)(OSCMessage&, int)) {
  parse();
  // CNMAT route(): the pattern has to match whole address parts from the left.
  size_t n = strlen(pattern);
  if (address_.compare(0, n, pattern) != 0) return false;
  if (address_.size() > n && address_[n] != '/') return false;
  callback(*this, (int)n);
  return true;
}

int OSCMessage::getString(int i, char* out, int size) {
  if (!isString(i) || size <= 0) return 0;
  snprintf(out, size, "%s", args_[i].s.c_str());
  return (int)strlen(out);
}

int main(int argc, char** argv) {
  if (argc < 4) {
    std::cerr << "usage: node <packets.txt> <end_ms> <trace.csv> [udp_queue]\n";
    return 2;
  }
  serial_on = getenv("HOST_SERIAL") != nullptr;
  std::ifstream in(argv[1]);
  std::string line;
  while (std::getline(in, line)) {
    std::istringstream row(line);
    Packet p;
    std::string hex;
    if (!(row >> p.ms >> hex)) continue;
    for (size_t i = 0; i + 1 < hex.size(); i += 2) p.bytes.push_back((uint8_t)strtol(hex.substr(i, 2).c_str(), nullptr, 16));
    packets.push_back(p);
  }
  double end_ms = atof(argv[2]);
  trace.open(argv[3]);
  if (argc > 4) queue_limit = (size_t)atoi(argv[4]);

  setup();
  start_us = host::now_us;
  started = true;
  while (visit_ms() < end_ms) {
    loop();
    host::now_us += 1000;  // one pass of loop() takes about a millisecond
  }
  return 0;
}
