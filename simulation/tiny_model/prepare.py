"""Cut training faces for the ESP32-size model out of CREMA-D and EmoNet-Face.

Faces are found with the same Haar cascade and the same settings as the host
(python_host/vision/face_tracker.py), so the model is trained on the kind of
box it will be given.

    python -m simulation.tiny_model.prepare --crema DIR --emonet DIR --out faces.npz

CREMA-D: 91 professional actors, Open Database License.
EmoNet-Face Big: computer-generated faces, CC BY 4.0. A few of its .tar files
are enough. It is here mostly for surprise, which CREMA-D does not have.
"""

import argparse
import collections
import glob
import json
import math
import multiprocessing as mp
import os
import tarfile

import cv2
import numpy as np

STATES = ("BLOOM", "ALERT", "SOOTHE")
MARGIN = 1.25      # stored crop is this much larger than the Haar box
SIZE = 80          # stored crop size in pixels

CREMA = {"HAP": "BLOOM", "ANG": "ALERT", "DIS": "ALERT", "FEA": "ALERT", "NEU": "SOOTHE", "SAD": "SOOTHE"}
FRACTIONS = (0.30, 0.42, 0.54, 0.66, 0.78)

EMONET = {
    "BLOOM": ("Affection", "Amusement", "Astonishment_Surprise", "Awe", "Contentment", "Elation",
              "Hope_Enthusiasm_Optimism", "Thankfulness_Gratitude", "Triumph"),
    "ALERT": ("Anger", "Disgust", "Fear", "Impatience_and_Irritability", "Malevolence_Malice"),
    "SOOTHE": ("Concentration", "Contemplation", "Disappointment", "Emotional_Numbness", "Fatigue_Exhaustion",
               "Longing", "Sadness"),
}
EMONET_STATE = {name: state for state, names in EMONET.items() for name in names}

_cascade = None


def _face_crop(gray, smallest=60):
    """Largest Haar face as a SIZE x SIZE crop with some margin, or None."""
    global _cascade
    if _cascade is None:
        cv2.setNumThreads(1)
        _cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
    rects = _cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(smallest, smallest))
    if len(rects) == 0:
        return None
    x, y, w, h = max(rects, key=lambda r: r[2] * r[3])
    side = w * MARGIN
    cx, cy = x + w / 2.0, y + h / 2.0
    scale = SIZE / side
    matrix = np.float32([[scale, 0, SIZE / 2.0 - cx * scale], [0, scale, SIZE / 2.0 - cy * scale]])
    interp = cv2.INTER_AREA if scale < 1 else cv2.INTER_LINEAR
    return cv2.warpAffine(gray, matrix, (SIZE, SIZE), flags=interp, borderMode=cv2.BORDER_REPLICATE)


def _crema_clip(path):
    actor, _, emotion, _ = os.path.basename(path).split("_")
    cap = cv2.VideoCapture(path)
    frames = []
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        frames.append(cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY))
    cap.release()
    out = []
    for f in FRACTIONS if frames else ():
        crop = _face_crop(frames[int(len(frames) * f)])
        if crop is not None:
            out.append(crop)
    return STATES.index(CREMA[emotion]), int(actor), emotion, out


def _emonet_label(record):
    """(state, emotion) when one feeling clearly dominates the ratings (0 to 7), else None."""
    judged = record["metadata"][0]
    if not judged["model"].startswith("gemini"):
        return None
    ratings = {k: float(v["rating"]) for k, v in judged["predictions"]["emotions"].items()
               if isinstance(v, dict) and isinstance(v.get("rating"), (int, float)) and not math.isnan(v["rating"])}
    if not ratings:
        return None
    name = max(ratings, key=ratings.get)
    if ratings[name] <= 1:
        return "SOOTHE", "nothing in particular"
    state = EMONET_STATE.get(name)
    rest = max((r for k, r in ratings.items() if EMONET_STATE.get(k) != state), default=0)
    return (state, name) if state and ratings[name] >= 4 and rest <= ratings[name] - 2 else None


def _emonet_image(args):
    data, state, name = args
    gray = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_GRAYSCALE)
    gray = cv2.resize(gray, (320, 320), interpolation=cv2.INTER_AREA)
    # These are close-ups. The border lets the cascade see the whole face; the size keeps out lips and necks.
    crop = _face_crop(cv2.copyMakeBorder(gray, 80, 80, 80, 80, cv2.BORDER_REPLICATE), smallest=150)
    return STATES.index(state), -1, name, [] if crop is None else [crop]


def _emonet_images(folder):
    for path in sorted(glob.glob(os.path.join(folder, "*.tar"))):
        with tarfile.open(path) as tar:
            image = None
            for member in tar:                 # <id>.jpg is followed by <id>.json
                if member.name.endswith(".jpg"):
                    image = tar.extractfile(member).read()
                elif member.name.endswith(".json"):
                    label = _emonet_label(json.loads(tar.extractfile(member).read()))
                    if label:
                        yield (image, *label)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--crema")
    parser.add_argument("--emonet")
    parser.add_argument("--out", required=True)
    parser.add_argument("--jobs", type=int, default=mp.cpu_count())
    args = parser.parse_args()

    results = []
    with mp.Pool(args.jobs) as pool:
        if args.crema:
            clips = sorted(glob.glob(os.path.join(args.crema, "**", "*.flv"), recursive=True))
            results += pool.map(_crema_clip, clips, chunksize=16)
        if args.emonet:
            results += pool.imap(_emonet_image, _emonet_images(args.emonet), chunksize=16)

    x, y, who, name = [], [], [], []
    for label, actor, emotion, crops in results:
        for crop in crops:
            x.append(crop)
            y.append(label)
            who.append(actor)
            name.append(emotion)
    np.savez(args.out, x=np.stack(x), y=np.array(y, np.int8), who=np.array(who, np.int32), name=np.array(name))
    print(len(x), "faces;", dict(collections.Counter(STATES[i] for i in y)))


if __name__ == "__main__":
    main()
