"""Labels to motion: run every logged visit through the mappings and the firmware.

    python -m simulation.replay

reads `results/labels/`, writes the tables in `results/` and prints them. No
camera, model, video or ESP32 is needed for this half of the simulation.
"""

import argparse
import collections
import csv
import glob
import multiprocessing as mp
import os

import numpy as np

from . import firmware, mapping, measure

HERE = os.path.dirname(os.path.abspath(__file__))
RECOGNISERS = {
    "vit_shown": "ViT as exhibited",
    "vit_boxes": "ViT, label table put right",
    "vit": "ViT, label table put right, no preview boxes in the picture",
    "tiny": "ESP32-size model",
    "script": "always right",
}
CONDITIONS = [("direct", None), ("vote", None), ("leaky", None),
              ("pool", "safe"), ("pool", None), ("pool", "dramatic")]
ACCURACIES = (0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0)
ERROR_RUNS = {"flicker": None, "misread": 6}       # mean length of a wrong answer, in pool steps
SEEDS = 5


def name_of(choice, temperament):
    return f"{choice} ({temperament})" if temperament else choice


def _replay(job):
    """Everything about one visit: recogniser scores, behaviour, motion."""
    path, with_motion = job
    rows = mapping.read_labels(path)
    seconds = rows[-1]["t"] + 0.1
    out = {"visit": os.path.basename(path)[:-4], "recogniser": {}, "behaviour": {}, "motion": {}, "noise": {}}

    for source in RECOGNISERS:
        if source == "tiny" and all(r["tiny_0"] is None for r in rows):
            continue
        if source != "script":
            hits = collections.Counter()
            for i, row in enumerate(rows):
                # Both models are scored on the frames the pool would have asked about.
                if row["phase"] == "none" or row["clean_0"] is None:
                    continue
                seen = mapping.perception_at(rows, i, source)["vit_emotion"]
                state = mapping.EmotionReactor.HUMAN_TO_FLOWER[seen["dominant"]]
                hits[row["phase"], state, round(seen["confidence"], 2)] += 1
            out["recogniser"][source] = hits
        for choice, temperament in CONDITIONS:
            steps, packets = mapping.run(rows, source, choice, temperament)
            key = source, name_of(choice, temperament)
            out["behaviour"][key] = measure.behaviour(rows, steps)
            if with_motion and temperament is None:
                petal = firmware.run("luminroot", packets, seconds)
                motor = firmware.run("velcryn", packets, seconds)
                out["motion"][key] = (measure.petals(petal, seconds),
                                      measure.queue("velcryn", motor, packets, steps, seconds))

    for kind, run in ERROR_RUNS.items():
        for accuracy in ACCURACIES:
            for choice in ("direct", "vote", "pool"):
                out["noise"][kind, accuracy, choice] = [
                    measure.behaviour(rows, mapping.run(mapping.with_errors(rows, accuracy, run, seed), "script", choice)[0])
                    for seed in range(SEEDS)]
    return out


def recall(hits, state):
    asked = [k for k in hits if mapping.EmotionReactor.HUMAN_TO_FLOWER[
        {"calm": "neutral"}.get(k[0], k[0])] == state]
    total = sum(hits[k] for k in asked)
    return sum(hits[k] for k in asked if k[1] == state) / total if total else float("nan")


def recogniser_rates(counters):
    hits = sum(counters, collections.Counter())
    each = {s: recall(hits, s) for s in mapping.STATES}
    return {"balanced": float(np.mean(list(each.values()))), **each}


def _by_actor(visits, pick):
    out = collections.defaultdict(list)
    for v in visits:
        got = pick(v)
        if got is not None:
            out[v["visit"].split("_")[0]] += got if isinstance(got, list) else [got]
    return out


def table(visits, keys, pick, summarise, columns):
    """One row per key: the number and its 95 % interval over actors."""
    rows = []
    for key in keys:
        by_actor = _by_actor(visits, lambda v: pick(v, key))
        if not by_actor:
            continue
        value = summarise([x for xs in by_actor.values() for x in xs])
        low_high = measure.interval(by_actor, summarise)
        row = dict(zip(columns, key if isinstance(key, tuple) else (key,)))
        for k, v in value.items():
            row[k], row[k + "_low"], row[k + "_high"] = (round(float(x), 4) for x in (v, *low_high[k]))
        rows.append(row)
    return rows


def write(path, rows):
    with open(path, "w", newline="") as f:
        writer = csv.DictWriter(f, list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)


def show(title, rows, labels):
    print("\n" + title)
    names = [k for k in rows[0] if k not in labels and not k.endswith(("_low", "_high"))]
    print("  " + "".join(f" {x:>20.20}" for x in labels + names))
    for r in rows:
        print("  " + "".join(f" {str(r[x]):>20.20}" for x in labels) + "".join(f" {r[x]:>20.2f}" for x in names))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--labels", default=os.path.join(HERE, "results", "labels"))
    parser.add_argument("--out", default=os.path.join(HERE, "results"))
    parser.add_argument("--no-firmware", action="store_true", help="skip the sketches (they need g++)")
    parser.add_argument("--jobs", type=int, default=mp.cpu_count())
    args = parser.parse_args()

    paths = sorted(glob.glob(os.path.join(args.labels, "*.csv")))
    if not args.no_firmware:
        for node in ("luminroot", "velcryn"):
            firmware.build(node)
    with mp.Pool(args.jobs) as pool:
        visits = pool.map(_replay, [(p, not args.no_firmware) for p in paths], chunksize=1)
    os.makedirs(args.out, exist_ok=True)

    sources = [s for s in RECOGNISERS if s in visits[0]["recogniser"]]
    rows = table(visits, sources, lambda v, k: v["recogniser"][k], recogniser_rates, ["recogniser"])
    write(os.path.join(args.out, "recognisers.csv"), rows)
    show(f"What the recognisers got right, share of pool steps, {len(visits)} visits", rows, ["recogniser"])

    keys = list(visits[0]["behaviour"])
    rows = table(visits, keys, lambda v, k: v["behaviour"][k], measure.rates, ["recogniser", "mapping"])
    write(os.path.join(args.out, "behaviour.csv"), rows)
    show("What the garden did", rows, ["recogniser", "mapping"])

    counts = collections.Counter()
    for v in visits:
        for (source, choice), b in v["behaviour"].items():
            counts.update((source, choice, emotion, shown) for emotion, shown in b["shown"])
    write(os.path.join(args.out, "by_expression.csv"),
          [dict(zip(("recogniser", "mapping", "expression", "garden", "phases"), (*k, n)))
           for k, n in sorted(counts.items())])

    if not args.no_firmware:
        keys = list(visits[0]["motion"])
        rows = table(visits, keys, lambda v, k: v["motion"][k], measure.motion, ["recogniser", "mapping"])
        write(os.path.join(args.out, "motion.csv"), rows)
        show("What the firmware did with it", rows, ["recogniser", "mapping"])

    keys = list(visits[0]["noise"])
    rows = table(visits, keys, lambda v, k: v["noise"][k], measure.rates, ["errors", "accuracy", "mapping"])
    write(os.path.join(args.out, "noise.csv"), rows)
    show("With a made-up recogniser of known accuracy", rows, ["errors", "accuracy", "mapping"])


if __name__ == "__main__":
    main()
