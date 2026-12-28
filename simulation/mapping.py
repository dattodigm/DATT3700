"""Labels to OSC packets: the installation's emotion pool, and simpler things to compare it with.

`EmotionReactor` runs unmodified on a virtual clock. The alternatives reuse its
label table, its dispatch rules and its limit of one command per node every
1.2 s; they differ only in how a state is chosen.
"""

import collections
import csv
import random

from pythonosc.osc_message_builder import OscMessageBuilder

from python_host.network.coordinate_publisher import CoordinatePublisher
from python_host.network.osc_sender import OSCSender
from python_host.vision import emotion_reactor
from python_host.vision.emotion_reactor import EmotionReactor

from .recognise import TICK, VIT_LAG
from .visits import FPS

HOST_ORDER = ("angry", "disgust", "fear", "happy", "sad", "surprise", "neutral")     # exhibited vit_emotion.py
MODEL_ORDER = ("angry", "disgust", "fear", "happy", "neutral", "sad", "surprise")    # how the weights were trained
STATES = ("BLOOM", "ALERT", "SOOTHE")
TINY_LAG = 0.1
POLL_JITTER = 0.01       # a browser timer fires a few milliseconds late, never early
SCRIPT_CONFIDENCE = 0.8
TINY_LABEL = {"BLOOM": "happy", "ALERT": "angry", "SOOTHE": "neutral"}

NODES = {"luminroot": "sue", "velcryn": "kait", "sentivora_motors": "sylvie", "sentivora_necks": "face_track"}
TRACKED = "sentivora_necks"      # the node the console has selected follows faces and gets no emotion commands

# The console's three presets (SHOWCASE_MODES in python_host/ui/templates/index.html).
TEMPERAMENTS = {
    "safe": dict(enter_th=2.0, exit_th=1.2, decay=0.92, shock_scale=1.2, bloom_gain=1.0, alert_gain=1.05,
                 soothe_gain=0.85, hold_bloom_ms=700, hold_alert_ms=520, hold_soothe_ms=2400, command_cooldown_ms=1400),
    "balanced": dict(enter_th=1.8, exit_th=1.0, decay=0.88, shock_scale=2.2, bloom_gain=1.25, alert_gain=1.35,
                     soothe_gain=0.75, hold_bloom_ms=600, hold_alert_ms=360, hold_soothe_ms=1800,
                     command_cooldown_ms=1200),
    "dramatic": dict(enter_th=1.45, exit_th=0.85, decay=0.83, shock_scale=4.0, bloom_gain=1.65, alert_gain=1.9,
                     soothe_gain=0.58, hold_bloom_ms=140, hold_alert_ms=80, hold_soothe_ms=2600,
                     command_cooldown_ms=800),
}


class Clock:
    """Stands in for the time module inside emotion_reactor."""

    def __init__(self):
        self.now = 1000.0

    def time(self):
        return self.now


class Direct(EmotionReactor):
    """The newest label is the state."""

    def _choose(self, state, has_face):
        return state if has_face and state else ("REST" if not has_face else self._current)

    def update(self, perception, has_face):
        now = emotion_reactor.time.time()
        dominant, confidence, model = self._extract_human_emotion(perception)
        self._source_emotion, self._source_confidence, self._source_model = dominant, confidence, model
        self._current = self._choose(self.HUMAN_TO_FLOWER.get(dominant), has_face)
        self._maybe_dispatch(now)
        return self.snapshot(now=now, has_face=has_face)


class Vote(Direct):
    """The commonest state of the last few labels, the usual cure for flicker."""

    window = 5

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._recent = collections.deque(maxlen=self.window)

    def _choose(self, state, has_face):
        self._recent.append(super()._choose(state, has_face))
        counts = collections.Counter(self._recent)
        best = max(counts.values())
        return next(s for s in reversed(self._recent) if counts[s] == best)


class LeakyOnly(EmotionReactor):
    """The pool without gains, shock, hysteresis and hold: only the leak and the highest level."""

    def _score_increment(self, flower, confidence):
        return max(0.03, min(1.0, float(confidence or 0.0)))

    def _decide_state(self, now, has_face):
        if not has_face and (now - self._last_face_ts) * 1000.0 >= self._no_face_timeout_ms:
            return "REST"
        return max(self._flower_scores, key=self._flower_scores.get)

    def _maybe_transition(self, desired, now):
        self._current = desired


MAPPINGS = {"direct": Direct, "vote": Vote, "leaky": LeakyOnly, "pool": EmotionReactor}


def read_labels(path):
    with open(path, newline="") as f:
        return [{k: (v if k in ("phase", "intended") else float(v) if v else None) for k, v in row.items()}
                for row in csv.DictReader(f)]


def with_errors(rows, accuracy, run=None, seed=0):
    """The script as read by a recogniser that is right `accuracy` of the time.

    A wrong answer is one of the other two states. Without `run` every pool step
    is a new draw, which is flicker. With it a wrong answer lasts `run` steps on
    average, which is a face that keeps being misread.
    """
    rng = random.Random(seed)
    wrong, step, out = 0, -1, []
    for row in rows:
        if int(row["t"] / TICK) != step:
            step = int(row["t"] / TICK)
            if run is None:
                wrong = rng.choice((1, 2)) if rng.random() >= accuracy else 0
            elif wrong:
                wrong = 0 if rng.random() < 1.0 / run else wrong
            elif rng.random() < (1 - accuracy) / (accuracy * run):
                wrong = rng.choice((1, 2))
        said = row["intended"]
        if said in STATES:
            said = STATES[(STATES.index(said) + wrong) % 3]
        out.append(dict(row, said=said))
    return out


def perception_at(rows, i, source):
    """What the recogniser had to say about frame i, in the host's format, or None."""
    if i < 0 or i >= len(rows):
        return None
    row = rows[i]
    if source == "script":        # always right, unless with_errors() says otherwise
        said = row.get("said", row["intended"])
        if not row["face"] or said not in STATES:
            return None
        return {"vit_emotion": {"dominant": TINY_LABEL[said], "confidence": SCRIPT_CONFIDENCE}}
    column, order = {
        "vit_shown": ("vit", HOST_ORDER),        # as exhibited: boxes in the picture, label table out of order
        "vit": ("clean", MODEL_ORDER),           # both put right
        "vit_table": ("clean", HOST_ORDER),      # clean picture, label table out of order
        "vit_boxes": ("vit", MODEL_ORDER),       # boxes in the picture, label table put right
        "tiny": ("tiny", STATES),
    }[source]
    scores = [row[f"{column}_{k}"] for k in range(len(order))]
    if scores[0] is None:
        return None
    best = max(range(len(order)), key=scores.__getitem__)
    name = TINY_LABEL[order[best]] if source == "tiny" else order[best]
    return {"vit_emotion": {"dominant": name, "confidence": scores[best]}}


class _Tap:
    """Takes the place of a UDP client and keeps the bytes instead of sending them."""

    def __init__(self, clock, node, packets):
        self._clock, self._node, self._packets = clock, node, packets

    def send_message(self, address, args):
        builder = OscMessageBuilder(address=address)
        for arg in args:
            builder.add_arg(arg)
        self._packets.append({"t": self._clock.now - 1000.0, "node": self._node, "address": address,
                              "args": list(args), "bytes": builder.build().dgram})


def run(rows, source="vit", mapping="pool", temperament=None, config=None, seed=3700):
    """Replay one visit. Returns (one record per pool step, packets)."""
    clock, packets = Clock(), []
    late = random.Random(seed)
    osc = OSCSender()
    for node in NODES:
        osc._clients[node] = _Tap(clock, node, packets)
    listeners = [{"name": n, "node_type": t} for n, t in NODES.items() if n != TRACKED]
    real_time, emotion_reactor.time = emotion_reactor.time, clock
    random.seed(seed)      # Velcryn's node picks one of three motions at random
    try:
        reactor = MAPPINGS[mapping](osc, get_target_devices=lambda: listeners)
        if temperament:
            reactor.update_config(TEMPERAMENTS[temperament])
        if config:
            reactor.update_config(config)

        osc.send_raw("sentivora_motors", "/auto", [0])         # what the operator clicks before opening
        osc.send_raw(TRACKED, "/track/auto", [1])

        lag = TINY_LAG if source == "tiny" else VIT_LAG
        steps, perception = [], {}
        published = _Publisher()
        next_tick, count = TICK, 1
        for i, row in enumerate(rows):
            t = i / FPS
            while next_tick <= t + 1e-9:
                clock.now = 1000.0 + next_tick
                perception = perception_at(rows, int(round((next_tick - lag) * FPS)), source) or perception
                has_face = bool(rows[min(len(rows) - 1, int(next_tick * FPS + 1e-6))]["face"])
                seen = reactor.update(perception, has_face)
                steps.append({"t": round(next_tick, 3), "phase": row["phase"], "intended": row["intended"],
                              "face": int(has_face),
                              "label": EmotionReactor.HUMAN_TO_FLOWER.get((perception.get("vit_emotion") or {}).get("dominant"))
                              if has_face else None,
                              "state": seen["flower_emotion"], **{f"level_{k}": v for k, v in seen["scores"].items()}})
                count += 1
                next_tick = TICK * count + late.uniform(0, POLL_JITTER)
            clock.now = 1000.0 + t
            if row["face"] and published.moved(1.0 - row["x"], row["y"]):      # invert_x=True in app.py
                osc.send_raw(TRACKED, "/track/norm", [round(1.0 - row["x"], 4), round(row["y"], 4)], source="auto")
        return steps, packets
    finally:
        emotion_reactor.time = real_time


class _Publisher:
    """The dead band of CoordinatePublisher without its thread."""

    _should_send = CoordinatePublisher._should_send

    def __init__(self, deadband=0.01):
        self._last_norm = None
        self._deadband = deadband

    def moved(self, x, y):
        if not self._should_send(x, y, self._deadband):
            return False
        self._last_norm = (x, y)
        return True
