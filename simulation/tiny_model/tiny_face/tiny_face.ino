// Times the small model on a real ESP32 and checks its answers.
//
// Open this folder in the Arduino IDE, choose your board, upload, and read the
// serial monitor at 115200 baud. It needs no camera, no Wi-Fi and no library.
#include "tiny_face.h"
#include "tiny_face_samples.h"

static const char *const MOODS[] = {"BLOOM", "ALERT", "SOOTHE"};

void setup() {
  Serial.begin(115200);
  delay(1000);
}

void loop() {
  Serial.printf("\n%s at %u MHz, %u bytes of heap free\n", ESP.getChipModel(), (unsigned)getCpuFrequencyMhz(),
                (unsigned)ESP.getFreeHeap());
  int same = 0;
  uint32_t total = 0;
  for (int i = 0; i < TINY_FACE_SAMPLES; i++) {
    float p[TINY_FACE_MOODS];
    uint32_t start = micros();
    int mood = tiny_face_run(tiny_face_samples[i], p);
    total += micros() - start;
    bool ok = true;
    for (int m = 0; m < TINY_FACE_MOODS; m++) ok &= (int)(p[m] * 1000 + 0.5f) == tiny_face_expected[i][m];
    same += ok;
    Serial.printf("face %d: %-6s  bloom %.3f  alert %.3f  soothe %.3f  %s\n", i, MOODS[mood], p[0], p[1], p[2],
                  ok ? "same as on the computer" : "DIFFERENT");
  }
  Serial.printf("%d of %d the same, %.2f ms per face\n", same, TINY_FACE_SAMPLES,
                total / 1000.0 / TINY_FACE_SAMPLES);
  delay(5000);
}
