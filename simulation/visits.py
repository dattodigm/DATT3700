"""Scripted visits: who stands in front of the garden, when, and with which face.

The installation kept no log at the show, so a visit is staged from RAVDESS,
a public set of clips in which 24 actors show eight expressions on camera
(Livingstone and Russo 2018, CC BY-NC-SA 4.0). Every actor visits twice. A visit
starts with an empty frame, goes back to a neutral face between expressions, and
ends with the actor walking off. Over both visits each actor shows each of the
six expressions once.

The clips are studio recordings. `GalleryCamera` puts them in front of something
closer to the hidden webcam: a smaller face that drifts and changes distance, in
low light, with sensor noise.
"""

import glob
import os
import random
from dataclasses import dataclass, field

import cv2
import numpy as np

EMOTIONS = {1: "neutral", 2: "calm", 3: "happy", 4: "sad", 5: "angry", 6: "fear", 7: "disgust", 8: "surprise"}

# What the garden is meant to do for each expression (EmotionReactor.HUMAN_TO_FLOWER).
INTENDED = {
    "neutral": "SOOTHE", "calm": "SOOTHE", "sad": "SOOTHE",
    "happy": "BLOOM", "surprise": "BLOOM",
    "angry": "ALERT", "fear": "ALERT", "disgust": "ALERT",
}

EMPTY_BEFORE = 2.0
EMPTY_AFTER = 6.0
FPS = 10.0
WIDTH, HEIGHT = 1280, 720


@dataclass
class Phase:
    emotion: str          # "none" while nobody is there
    start: float
    end: float
    clips: list = field(default_factory=list)

    @property
    def intended(self):
        return INTENDED.get(self.emotion, "REST")


@dataclass
class Visit:
    name: str
    actor: int
    phases: list

    @property
    def length(self):
        return self.phases[-1].end

    def phase_at(self, t):
        for phase in self.phases:
            if t < phase.end:
                return phase
        return self.phases[-1]


def _length(path):
    cap = cv2.VideoCapture(path)
    seconds = cap.get(cv2.CAP_PROP_FRAME_COUNT) / cap.get(cv2.CAP_PROP_FPS)
    cap.release()
    return seconds


def script(folder, seed=3700):
    """Return the 48 visits. The same folder and seed always give the same script."""
    by_actor = {}
    for path in sorted(glob.glob(os.path.join(folder, "**", "01-01-*.mp4"), recursive=True)):
        part = [int(p) for p in os.path.splitext(os.path.basename(path))[0].split("-")]
        by_actor.setdefault(part[6], {}).setdefault(EMOTIONS[part[2]], {}).setdefault(part[3], []).append(path)

    visits = []
    for actor, clips in sorted(by_actor.items()):
        rng = random.Random(seed * 100 + actor)
        still = clips["neutral"][1] + clips["calm"][1] + clips["calm"][2]
        rng.shuffle(still)
        shown = ["happy", "surprise", "angry", "fear", "disgust", "sad"]
        rng.shuffle(shown)
        for half in range(2):
            plan = []
            for k, emotion in enumerate(shown[half * 3:half * 3 + 3]):
                plan.append(("neutral", [still.pop(), still.pop()]))
                pair = [rng.choice(clips[emotion][1]), rng.choice(clips[emotion][2])]  # one normal, one strong
                rng.shuffle(pair)
                plan.append((emotion, pair))
            t = EMPTY_BEFORE
            phases = [Phase("none", 0.0, t)]
            for emotion, paths in plan:
                end = t + sum(_length(p) for p in paths)
                phases.append(Phase(emotion, t, end, paths))
                t = end
            phases.append(Phase("none", t, t + EMPTY_AFTER))
            visits.append(Visit(f"actor{actor:02d}_{'ab'[half]}", actor, phases))
    return visits


class GalleryCamera:
    """Plays a visit as webcam frames, FPS per second."""

    def __init__(self, visit, studio=False):
        self.visit = visit
        self.studio = studio
        rng = np.random.default_rng(visit.actor * 10 + (visit.name[-1] == "b"))
        self._phase = rng.uniform(0, 2 * np.pi, 4)
        self._drift = rng.uniform(0.05, 0.13)              # share of the frame width
        self._distance = rng.uniform(0.38, 0.52)           # size relative to the studio clip
        gamma, gain = rng.uniform(1.0, 1.5), rng.uniform(0.45, 0.85)     # dim room
        self._noise = rng.normal(0, 6.0, (HEIGHT + 64, WIDTH + 64)).astype(np.int8)
        self._rng = rng
        self._lut = (255 * gain * (np.arange(256) / 255.0) ** gamma).astype(np.uint8)

    def _place(self, frame, t):
        a, b, c, d = self._phase
        scale = self._distance * (1 + 0.15 * np.sin(2 * np.pi * t / 23 + a))
        x = 0.5 + self._drift * np.sin(2 * np.pi * t / 11 + b) + 0.4 * self._drift * np.sin(2 * np.pi * t / 4.3 + c)
        y = 0.52 + 0.03 * np.sin(2 * np.pi * t / 7 + d)
        # The face sits a little above the middle of a RAVDESS frame.
        matrix = np.float32([[scale, 0, x * WIDTH - scale * WIDTH / 2], [0, scale, y * HEIGHT - scale * HEIGHT * 0.42]])
        edge = tuple(int(v) for v in frame[4:40, 4:40].reshape(-1, 3).mean(axis=0))
        small = cv2.GaussianBlur(frame, (0, 0), 0.45 / scale)
        return cv2.warpAffine(small, matrix, (WIDTH, HEIGHT), flags=cv2.INTER_LINEAR, borderValue=edge)

    def _expose(self, frame):
        if self.studio:
            return frame
        dy, dx = self._rng.integers(0, 64, 2)
        noise = self._noise[dy:dy + HEIGHT, dx:dx + WIDTH]
        dark = cv2.LUT(frame, self._lut)
        return cv2.add(dark, cv2.merge([noise] * 3).astype(np.int16), dtype=cv2.CV_8U)

    def frames(self):
        """Yield (seconds, BGR frame)."""
        blank = np.full((HEIGHT, WIDTH, 3), 170, np.uint8)
        step = 1.0 / FPS
        i = 0
        for phase in self.visit.phases:
            if not phase.clips:
                while i * step < phase.end - 1e-9:
                    yield i * step, self._expose(blank)
                    i += 1
                continue
            start = phase.start
            for path in phase.clips:
                cap = cv2.VideoCapture(path)
                fps = cap.get(cv2.CAP_PROP_FPS)
                count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
                at = -1
                frame = None
                while i * step < start + count / fps - 1e-9:
                    want = min(count - 1, int((i * step - start) * fps))
                    while at < want and cap.grab():
                        at += 1
                        if at == want:
                            ok, got = cap.retrieve()
                            frame = got if ok else frame
                    if at < want or frame is None:      # a clip can be a frame shorter than it says
                        at = want
                    if frame is not None:
                        placed = frame if self.studio else self._place(frame, i * step)
                        yield i * step, self._expose(placed)
                    i += 1
                cap.release()
                start += count / fps
