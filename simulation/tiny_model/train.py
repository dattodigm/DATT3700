"""Train the ESP32-size network on the CPU.

    python -m simulation.tiny_model.train --faces faces.npz --out tiny_face.pt

Actors are split, not clips: the validation actors never appear in training.
RAVDESS, the set the replay uses, is not touched here at all.
"""

import argparse
import time

import cv2
import numpy as np
import torch
from torch.nn import functional as F

from .model import INPUT, INPUT_SCALE, WIDTHS, TinyFace, cost, standardise
from .prepare import MARGIN, SIZE, STATES

VALIDATION_ACTORS = range(1074, 1092)      # 18 of the 91 CREMA-D actors

# What the labels of the two sets have in common. Each is drawn equally often within its state,
# otherwise the few surprised faces disappear among the smiles.
EXPRESSIONS = {
    "BLOOM": (("HAP", "Affection", "Amusement", "Contentment", "Elation", "Hope_Enthusiasm_Optimism",
               "Thankfulness_Gratitude", "Triumph"), ("Astonishment_Surprise", "Awe")),
    "ALERT": (("ANG", "Anger", "Impatience_and_Irritability", "Malevolence_Malice"), ("DIS", "Disgust"), ("FEA", "Fear")),
    "SOOTHE": (("NEU", "nothing in particular", "Concentration", "Contemplation"),
               ("SAD", "Sadness", "Disappointment", "Emotional_Numbness", "Fatigue_Exhaustion", "Longing")),
}


def centre(crops):
    """The Haar box itself, without the margin, at network size."""
    inner = SIZE / MARGIN
    scale = INPUT / inner
    matrix = np.float32([[scale, 0, INPUT / 2 - SIZE / 2 * scale], [0, scale, INPUT / 2 - SIZE / 2 * scale]])
    return np.stack([cv2.warpAffine(c, matrix, (INPUT, INPUT), flags=cv2.INTER_AREA) for c in crops])


def augment(crops, rng):
    """What a cheap camera and a loose face box do to a face."""
    inner = SIZE / MARGIN
    ys, xs = np.mgrid[:INPUT, :INPUT] - INPUT / 2
    out = np.empty((len(crops), INPUT, INPUT), np.uint8)
    for i, crop in enumerate(crops):
        scale = INPUT / inner * rng.uniform(0.88, 1.14)
        angle = rng.normal(0, 7)
        matrix = cv2.getRotationMatrix2D((SIZE / 2, SIZE / 2), angle, scale)
        matrix[:, 2] += INPUT / 2 - SIZE / 2 + rng.uniform(-3, 3, 2)
        if rng.random() < 0.4:                                  # a face far from the camera
            small = int(rng.integers(24, 56))
            crop = cv2.resize(cv2.resize(crop, (small, small), interpolation=cv2.INTER_AREA), (SIZE, SIZE))
        image = cv2.warpAffine(crop, matrix, (INPUT, INPUT), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        if rng.random() < 0.5:
            image = image[:, ::-1]
        if rng.random() < 0.5:                                  # another wall behind the head
            wall = np.clip(4 * np.hypot(xs / rng.uniform(19, 24), ys / rng.uniform(25, 30)) - 4, 0, 1)
            image = image * (1 - wall) + rng.uniform(0, 255) * wall
        image = 255 * (image / 255.0) ** np.exp(rng.normal(0, 0.3))
        if rng.random() < 0.3:                                  # light from one side
            image = image * np.linspace(rng.uniform(0.4, 1), rng.uniform(0.4, 1), INPUT)[None, :]
        image = image * rng.uniform(0.4, 1.0) + rng.normal(0, rng.uniform(0, 7), image.shape)
        if rng.random() < 0.2:                                  # a hand, hair, a phone
            h, w = rng.integers(6, 18, 2)
            y, x = rng.integers(0, INPUT - h), rng.integers(0, INPUT - w)
            image[y:y + h, x:x + w] = rng.uniform(0, 255)
        out[i] = np.clip(image, 0, 255)
    return out


def tensor(crops):
    return torch.from_numpy(standardise(crops).astype(np.float32) * INPUT_SCALE)[:, None]


def balanced_accuracy(logits, labels):
    guess = logits.argmax(1)
    return float(np.mean([(guess[labels == k] == k).mean() for k in range(3)]))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--faces", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--epochs", type=int, default=30)
    parser.add_argument("--batch", type=int, default=128)
    parser.add_argument("--rate", type=float, default=3e-3)
    parser.add_argument("--width", type=float, default=1.0)
    parser.add_argument("--seed", type=int, default=0)
    args = parser.parse_args()

    torch.manual_seed(args.seed)
    rng = np.random.default_rng(args.seed)
    data = np.load(args.faces)
    x, y, who, name = data["x"], data["y"].astype(np.int64), data["who"], data["name"]
    held_out = np.isin(who, list(VALIDATION_ACTORS))
    held_out |= (who < 0) & (rng.random(len(who)) < 0.1)
    train, val = np.flatnonzero(~held_out), np.flatnonzero(held_out)
    val_x, val_y = tensor(centre(x[val])), y[val]
    val_real = who[val] > 0

    model = TinyFace(tuple(int(round(w * args.width / 4) * 4) for w in WIDTHS))
    print("parameters %d, multiply-accumulates %d" % cost(model), flush=True)
    # Every epoch sees as many BLOOM as ALERT as SOOTHE faces.
    pools = [[train[np.isin(name[train], names)] for names in EXPRESSIONS[s]] for s in STATES]
    per_state = int(np.median([sum(map(len, p)) for p in pools]))
    steps = args.epochs * (sum(per_state // len(p) * len(p) for p in pools) // args.batch)
    optimiser = torch.optim.AdamW(model.parameters(), lr=args.rate, weight_decay=2e-2)
    schedule = torch.optim.lr_scheduler.OneCycleLR(optimiser, args.rate, total_steps=steps, pct_start=0.2)
    best = 0.0
    for epoch in range(args.epochs):
        started, total = time.time(), 0.0
        order = np.concatenate([rng.choice(p, per_state // len(state), replace=len(p) < per_state // len(state))
                                for state in pools for p in state])
        rng.shuffle(order)
        model.train()
        for k in range(len(order) // args.batch):
            index = order[k * args.batch:(k + 1) * args.batch]
            loss = F.cross_entropy(model(tensor(augment(x[index], rng))), torch.from_numpy(y[index]), label_smoothing=0.1)
            optimiser.zero_grad()
            loss.backward()
            optimiser.step()
            schedule.step()
            total += loss.item()
        model.eval()
        with torch.no_grad():
            logits = torch.cat([model(b) for b in val_x.split(512)]).numpy()
        real, made = (balanced_accuracy(logits[m], val_y[m]) for m in (val_real, ~val_real))
        print(f"epoch {epoch + 1:2d}  loss {total / (k + 1):.3f}  held-out actors {real:.3f}  "
              f"generated faces {made:.3f}  {time.time() - started:.0f} s", flush=True)
        if (real + made) / 2 >= best:           # surprise is only among the generated faces
            best = (real + made) / 2
            torch.save({"widths": model.widths, "state": model.state_dict()}, args.out)
    print("best mean of the two %.3f; states %s" % (best, ", ".join(STATES)))


if __name__ == "__main__":
    main()
