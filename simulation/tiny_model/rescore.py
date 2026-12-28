"""Fill the small model's columns again after a new training run, without the videos.

    python -m simulation.tiny_model.rescore --crops DIR [--labels DIR]

The crops are what `recognise --crops DIR` kept: the 48 x 48 inputs of every frame.
"""

import argparse
import csv
import glob
import os

import numpy as np

from .runtime import TinyModel


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--crops", required=True)
    parser.add_argument("--labels", default=os.path.join(os.path.dirname(__file__), "..", "results", "labels"))
    args = parser.parse_args()
    tiny = TinyModel()
    for path in sorted(glob.glob(os.path.join(args.labels, "*.csv"))):
        kept = np.load(os.path.join(args.crops, os.path.basename(path)[:-4] + ".npz"))
        with open(path, newline="") as f:
            rows = list(csv.DictReader(f))
        for i, face in zip(kept["i"], kept["x"]):
            rows[i].update({f"tiny_{k}": round(float(s), 4) for k, s in enumerate(tiny.run(face))})
        with open(path, "w", newline="") as f:
            writer = csv.DictWriter(f, list(rows[0]))
            writer.writeheader()
            writer.writerows(rows)


if __name__ == "__main__":
    main()
