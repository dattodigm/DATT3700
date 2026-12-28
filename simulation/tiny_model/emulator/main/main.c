/* The small model on an emulated ESP32: same answers as on the computer? How many instructions?
 *
 * With `-icount shift=0` the emulator's clock moves one nanosecond per instruction,
 * so a microsecond of esp_timer is 1000 instructions. It does not model memory or
 * pipeline delays; for real milliseconds use ../tiny_face/tiny_face.ino on a board. */
#include <stdio.h>

#include "esp_timer.h"
#include "tiny_face.h"
#include "tiny_face_samples.h"

/* 3 instructions a turn, to check the clock. */
static void count_to(int n) { __asm__ volatile("1: nop\n addi %0, %0, -1\n bnez %0, 1b" : "+r"(n)); }

void app_main(void) {
  int64_t start = esp_timer_get_time();
  count_to(1000000);
  int64_t one = esp_timer_get_time() - start;
  printf("clock check: %lld thousand instructions for 3000 thousand\n", one);

  int same = 0;
  int64_t total = 0;
  for (int i = 0; i < TINY_FACE_SAMPLES; i++) {
    float p[TINY_FACE_MOODS];
    start = esp_timer_get_time();
    tiny_face_run(tiny_face_samples[i], p);
    total += esp_timer_get_time() - start;
    int ok = 1;
    for (int m = 0; m < TINY_FACE_MOODS; m++) ok &= (int)(p[m] * 1000 + 0.5f) == tiny_face_expected[i][m];
    same += ok;
    printf("face %d: bloom %.3f alert %.3f soothe %.3f %s\n", i, p[0], p[1], p[2], ok ? "same" : "DIFFERENT");
  }
  printf("%d of %d the same, %lld thousand instructions per face\n", same, TINY_FACE_SAMPLES, total / TINY_FACE_SAMPLES);
  printf("done\n");
}
