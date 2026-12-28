"""Call the C code of the ESP32 model from Python, so the replay uses the very same arithmetic."""

import ctypes
import os
import subprocess

import numpy as np

SOURCE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "tiny_face")
SIZE = 48


class TinyModel:
    def __init__(self, source=SOURCE):
        library = os.path.join(source, "build", "tiny_face.so")
        parts = [os.path.join(source, n) for n in ("tiny_face.c", "tiny_face.h", "tiny_face_weights.h")]
        if not os.path.exists(library) or os.path.getmtime(library) < max(map(os.path.getmtime, parts)):
            os.makedirs(os.path.dirname(library), exist_ok=True)
            mine = f"{library}.{os.getpid()}"
            subprocess.run(["gcc", "-O2", "-shared", "-fPIC", parts[0], "-o", mine, "-lm"], check=True)
            os.replace(mine, library)
        self._c = ctypes.CDLL(library)

    def run(self, face):
        """int8 (48, 48) to the probabilities of BLOOM, ALERT and SOOTHE."""
        face = np.ascontiguousarray(face, np.int8)
        out = (ctypes.c_float * 3)()
        self._c.tiny_face_run(face.ctypes.data_as(ctypes.c_void_p), out)
        return np.array(out)

    def crop(self, grey, box):
        """Cut a face box (x, y, w, h) out of a uint8 image."""
        grey = np.ascontiguousarray(grey, np.uint8)
        out = np.empty((SIZE, SIZE), np.int8)
        height, width = grey.shape
        self._c.tiny_face_crop(grey.ctypes.data_as(ctypes.c_void_p), width, height, *(int(v) for v in box),
                               out.ctypes.data_as(ctypes.c_void_p))
        return out

    def predict(self, grey, box):
        return self.run(self.crop(grey, box))
