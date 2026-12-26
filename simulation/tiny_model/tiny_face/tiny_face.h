/* A face in, one of the garden's three moods out. Plain C, integers only until
 * the last line, no libraries. The same file runs in the replay on a computer
 * and in the sketch on an ESP32, and gives the same numbers on both. */
#ifndef TINY_FACE_H
#define TINY_FACE_H

#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

#define TINY_FACE_SIZE 48

enum { TINY_FACE_BLOOM = 0, TINY_FACE_ALERT = 1, TINY_FACE_SOOTHE = 2, TINY_FACE_MOODS = 3 };

/* Cut a face box out of a grey image, shrink it to 48 x 48 and even out the light. */
void tiny_face_crop(const uint8_t *grey, int width, int height, int x, int y, int w, int h,
                    int8_t out[TINY_FACE_SIZE * TINY_FACE_SIZE]);

/* Returns the most likely mood. probabilities adds up to 1. */
int tiny_face_run(const int8_t in[TINY_FACE_SIZE * TINY_FACE_SIZE], float probabilities[TINY_FACE_MOODS]);

#ifdef __cplusplus
}
#endif
#endif
