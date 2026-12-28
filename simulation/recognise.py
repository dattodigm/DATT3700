"""Camera to labels: play every visit through the installation's own vision code.

Face finding is `FaceTracker._process_frame`, called frame by frame instead of
from its camera thread. The ViT is `ViTEmotionDetector.predict` on the same JPEG
the host hands it. Nothing here smooths or maps anything; it only writes down
what the recognisers said, once per frame:

    results/labels/<visit>.csv
    t, phase, intended, face, x, y, w, vit_0..6, clean_0..6, tiny_0..2

vit_*   ViT scores on the host's frame, which has the preview boxes drawn on it
clean_* ViT scores on the same frame without the boxes
tiny_*  scores of the ESP32-size model (BLOOM, ALERT, SOOTHE)

The ViT columns are filled only on the frames the host would have finished
before the next step of the pool.
"""

import argparse
import csv
import multiprocessing as mp
import os

import cv2
import numpy as np

from python_host.vision.face_tracker import FaceTracker

from . import visits

TICK = 0.6        # the console page polls /api/faces every 600 ms and each poll advances the pool
VIT_LAG = 0.3     # sleep between inferences (0.2 s) plus one inference (about 0.1 s)

_vit = None
_tiny = None


def _models(vit_dir, tiny, threads):
    global _vit, _tiny
    cv2.setNumThreads(threads)
    if vit_dir:
        import torch

        from python_host.vision.vit_emotion import ViTEmotionDetector

        torch.set_num_threads(threads)
        _vit = ViTEmotionDetector(vit_dir)
        if not _vit.load_model():
            raise RuntimeError(f"cannot load the ViT from {vit_dir}")
    if tiny:
        from .tiny_model.runtime import TinyModel

        _tiny = TinyModel()


def _jpeg_round_trip(frame):
    _, buf = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, 70])
    return cv2.imdecode(buf, cv2.IMREAD_COLOR)


def vit_frames(length):
    """Index of the frame whose ViT result is the newest one at each pool step."""
    steps = np.arange(TICK, length, TICK)
    return {int(round((t - VIT_LAG) * visits.FPS)) for t in steps}


def play(visit, studio=False, crops=None):
    """Yield one row per frame of a visit. crops, if given, collects the tiny model's inputs."""
    tracker = FaceTracker()
    wanted = vit_frames(visit.length) if _vit else set()
    for i, (t, frame) in enumerate(visits.GalleryCamera(visit, studio=studio).frames()):
        clean = frame.copy()
        tracker._process_frame(frame)
        faces = tracker.get_all_faces()
        phase = visit.phase_at(t)
        row = {"t": round(t, 2), "phase": phase.emotion, "intended": phase.intended, "face": int(bool(faces))}
        if faces:
            target = tracker.get_tracking_target()
            face = max(faces, key=lambda f: f["area"])
            box = (face["x"], face["y"], face["w"], face["h"])
            row.update(x=target[0], y=target[1], w=face["w"])
            if i in wanted:
                shown = cv2.imdecode(np.frombuffer(tracker.get_frame_jpeg(), np.uint8), cv2.IMREAD_COLOR)
                for name, image in (("vit", shown), ("clean", _jpeg_round_trip(clean))):
                    result = _vit.predict(image, box)
                    row.update({f"{name}_{k}": round(s, 4) for k, s in enumerate(result["scores"])})
            if _tiny:
                crop = _tiny.crop(cv2.cvtColor(clean, cv2.COLOR_BGR2GRAY), box)
                if crops is not None:
                    crops[i] = crop
                scores = _tiny.run(crop)
                row.update({f"tiny_{k}": round(float(s), 4) for k, s in enumerate(scores)})
        yield row


FIELDS = (["t", "phase", "intended", "face", "x", "y", "w"]
          + [f"{n}_{k}" for n in ("vit", "clean") for k in range(7)] + [f"tiny_{k}" for k in range(3)])


def _write(args):
    visit, out, studio, crop_folder = args
    crops = {} if crop_folder else None
    with open(os.path.join(out, visit.name + ".csv"), "w", newline="") as f:
        writer = csv.DictWriter(f, FIELDS)
        writer.writeheader()
        writer.writerows(play(visit, studio, crops))
    if crops:
        np.savez_compressed(os.path.join(crop_folder, visit.name + ".npz"), i=list(crops), x=np.stack(list(crops.values())))
    return visit.name


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--ravdess", required=True, help="folder with the RAVDESS speech videos (01-01-*.mp4)")
    parser.add_argument("--vit", help="folder with the yst007/vit-emotion weights")
    parser.add_argument("--tiny", action="store_true", help="also run the ESP32-size model")
    parser.add_argument("--crops", help="keep the tiny model's 48 x 48 inputs in this folder")
    parser.add_argument("--out", default=os.path.join(os.path.dirname(__file__), "results", "labels"))
    parser.add_argument("--studio", action="store_true", help="skip the webcam simulation and use the clips as filmed")
    parser.add_argument("--only", help="only visits whose name contains this")
    parser.add_argument("--jobs", type=int, default=mp.cpu_count())
    args = parser.parse_args()

    for folder in filter(None, (args.out, args.crops)):
        os.makedirs(folder, exist_ok=True)
    todo = [v for v in visits.script(args.ravdess) if not args.only or args.only in v.name]
    with mp.Pool(args.jobs, _models, (args.vit, args.tiny, 1)) as pool:
        for k, name in enumerate(pool.imap_unordered(_write, [(v, args.out, args.studio, args.crops) for v in todo]), 1):
            print(f"{k}/{len(todo)} {name}", flush=True)


if __name__ == "__main__":
    main()
