#include "tiny_face.h"

#include <math.h>
#include <string.h>

#include "tiny_face_weights.h"

/* Cells on each side of a crop that do not count for its brightness: they may be wall. */
#define RIM 8

/* Two buffers take turns as input and output of a layer. */
static uint8_t buffers[2][TINY_FACE_BUFFER];

static inline uint8_t scale_to_u8(int32_t sum, int32_t multiplier, int shift) {
  int64_t v = ((int64_t)sum * multiplier + ((int64_t)1 << (shift - 1))) >> shift;
  return v < 0 ? 0 : v > 255 ? 255 : (uint8_t)v;
}

/* 3 x 3 over the single input channel. */
static void first_layer(const int8_t *in, uint8_t *out, int size, const tiny_layer *l) {
  int side = (size + l->stride - 1) / l->stride;
  for (int oy = 0; oy < side; oy++) {
    for (int ox = 0; ox < side; ox++) {
      int32_t patch[9];
      for (int k = 0; k < 9; k++) {
        int y = oy * l->stride + k / 3 - 1, x = ox * l->stride + k % 3 - 1;
        patch[k] = (y < 0 || x < 0 || y >= size || x >= size) ? 0 : in[y * size + x];
      }
      for (int c = 0; c < l->outputs; c++) {
        const int8_t *w = l->weights + c * 9;
        int32_t sum = l->bias[c];
        for (int k = 0; k < 9; k++) sum += w[k] * patch[k];
        *out++ = scale_to_u8(sum, l->multiplier[c], l->shift[c]);
      }
    }
  }
}

/* 3 x 3, each channel on its own. */
static void depthwise(const uint8_t *in, uint8_t *out, int size, const tiny_layer *l) {
  int side = (size + l->stride - 1) / l->stride, channels = l->inputs;
  int32_t sum[TINY_FACE_CHANNELS];
  for (int oy = 0; oy < side; oy++) {
    for (int ox = 0; ox < side; ox++) {
      memcpy(sum, l->bias, channels * sizeof(int32_t));
      for (int k = 0; k < 9; k++) {
        int y = oy * l->stride + k / 3 - 1, x = ox * l->stride + k % 3 - 1;
        if (y < 0 || x < 0 || y >= size || x >= size) continue;
        const uint8_t *p = in + (y * size + x) * channels;
        const int8_t *w = l->weights + k * channels;
        for (int c = 0; c < channels; c++) sum[c] += w[c] * p[c];
      }
      for (int c = 0; c < channels; c++) *out++ = scale_to_u8(sum[c], l->multiplier[c], l->shift[c]);
    }
  }
}

/* 1 x 1, mixes the channels of one pixel. */
static void pointwise(const uint8_t *in, uint8_t *out, int size, const tiny_layer *l) {
  for (int i = 0; i < size * size; i++, in += l->inputs) {
    const int8_t *w = l->weights;
    for (int c = 0; c < l->outputs; c++, w += l->inputs) {
      int32_t sum = l->bias[c];
      for (int k = 0; k < l->inputs; k++) sum += w[k] * in[k];
      *out++ = scale_to_u8(sum, l->multiplier[c], l->shift[c]);
    }
  }
}

int tiny_face_run(const int8_t in[TINY_FACE_SIZE * TINY_FACE_SIZE], float probabilities[TINY_FACE_MOODS]) {
  int size = TINY_FACE_SIZE, now = 0;
  first_layer(in, buffers[now], size, &tiny_layers[0]);
  size = (size + tiny_layers[0].stride - 1) / tiny_layers[0].stride;
  for (int i = 1; i < TINY_FACE_LAYERS; i++) {
    const tiny_layer *l = &tiny_layers[i];
    if (l->kind == TINY_DEPTHWISE) {
      depthwise(buffers[now], buffers[!now], size, l);
      size = (size + l->stride - 1) / l->stride;
    } else {
      pointwise(buffers[now], buffers[!now], size, l);
    }
    now = !now;
  }

  int channels = tiny_layers[TINY_FACE_LAYERS - 1].outputs;
  int32_t total[TINY_FACE_CHANNELS] = {0};
  const uint8_t *p = buffers[now];
  for (int i = 0; i < size * size; i++)
    for (int c = 0; c < channels; c++) total[c] += *p++;

  float score[TINY_FACE_MOODS], top = -1e30f, sum = 0;
  int best = 0;
  for (int m = 0; m < TINY_FACE_MOODS; m++) {
    int32_t v = tiny_dense_bias[m];
    for (int c = 0; c < channels; c++) v += tiny_dense_weights[m * channels + c] * total[c];
    score[m] = v * TINY_FACE_DENSE_SCALE;
    if (score[m] > top) top = score[m], best = m;
  }
  for (int m = 0; m < TINY_FACE_MOODS; m++) sum += probabilities[m] = expf(score[m] - top);
  for (int m = 0; m < TINY_FACE_MOODS; m++) probabilities[m] /= sum;
  return best;
}

void tiny_face_crop(const uint8_t *grey, int width, int height, int x, int y, int w, int h,
                    int8_t out[TINY_FACE_SIZE * TINY_FACE_SIZE]) {
  uint16_t cell[TINY_FACE_SIZE * TINY_FACE_SIZE]; /* average brightness, 8.4 fixed point */
  uint32_t sum = 0;
  uint64_t squares = 0;
  for (int oy = 0; oy < TINY_FACE_SIZE; oy++) {
    int y0 = y + oy * h / TINY_FACE_SIZE, y1 = y + (oy + 1) * h / TINY_FACE_SIZE;
    if (y1 <= y0) y1 = y0 + 1;
    for (int ox = 0; ox < TINY_FACE_SIZE; ox++) {
      int x0 = x + ox * w / TINY_FACE_SIZE, x1 = x + (ox + 1) * w / TINY_FACE_SIZE;
      if (x1 <= x0) x1 = x0 + 1;
      uint32_t s = 0;
      for (int yy = y0; yy < y1; yy++) {
        const uint8_t *row = grey + (yy < 0 ? 0 : yy >= height ? height - 1 : yy) * width;
        for (int xx = x0; xx < x1; xx++) s += row[xx < 0 ? 0 : xx >= width ? width - 1 : xx];
      }
      uint32_t n = (uint32_t)((y1 - y0) * (x1 - x0));
      uint16_t v = (uint16_t)((s * 16 + n / 2) / n);
      cell[oy * TINY_FACE_SIZE + ox] = v;
      if (oy < RIM || ox < RIM || oy >= TINY_FACE_SIZE - RIM || ox >= TINY_FACE_SIZE - RIM) continue;
      sum += v;
      squares += (uint32_t)v * v;
    }
  }
  const int cells = (TINY_FACE_SIZE - 2 * RIM) * (TINY_FACE_SIZE - 2 * RIM);
  float mean = (float)sum / cells;
  float deviation = sqrtf((float)((double)squares / cells - (double)mean * mean));
  if (deviation < 8 * 16) deviation = 8 * 16; /* do not blow up the noise of a flat patch */
  float gain = TINY_FACE_INPUT_STEPS / deviation;
  for (int i = 0; i < TINY_FACE_SIZE * TINY_FACE_SIZE; i++) {
    float v = roundf((cell[i] - mean) * gain);
    out[i] = (int8_t)(v < -127 ? -127 : v > 127 ? 127 : v);
  }
}
