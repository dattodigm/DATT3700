"""Draw the replay: one visit from script to petal, and the comparisons in results/*.csv.

    python -m simulation.figures [--out DIR] [--format png|pdf]
"""

import argparse
import csv
import glob
import itertools
import os
import statistics

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib import patheffects  # noqa: E402

from . import firmware, mapping, measure  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
STATE = {"BLOOM": "#e8890c", "ALERT": "#8e2aa8", "SOOTHE": "#009e8a", "REST": "#c9ccd1"}
INK, SOFT, LINE = "#1c1c1c", "#6b6f76", "#d9dce1"
READING = {"happy": "smile", "surprise": "surprise", "angry": "anger", "fear": "fear", "disgust": "disgust", "sad": "sadness",
           "neutral": "neutral", "calm": "neutral"}

PRESET = {"pool (safe)": "safe", "pool": "balanced", "pool (dramatic)": "dramatic"}

plt.rcParams.update({
    "font.family": ["Inter", "DejaVu Sans"], "font.size": 7.5, "text.color": INK, "axes.labelcolor": INK, "axes.edgecolor": LINE,
    "xtick.color": SOFT, "ytick.color": SOFT, "axes.linewidth": 0.8, "axes.spines.top": False, "axes.spines.right": False,
    "xtick.major.size": 0, "ytick.major.size": 0, "savefig.dpi": 200, "pdf.fonttype": 42,
})


def read(path):
    def number(v):
        try:
            return float(v)
        except ValueError:
            return v
    with open(path, newline="") as f:
        return [{k: number(v) for k, v in row.items()} for row in csv.DictReader(f)]


def typical(folder, *sources):
    """The visit closest to the median in state changes and answers, so that nobody picks a pretty one."""
    seen = {}
    for path in sorted(glob.glob(os.path.join(folder, "*.csv"))):
        rows = mapping.read_labels(path)
        numbers = []
        for source, choice in itertools.product(sources, ("direct", "pool")):
            b = measure.behaviour(rows, mapping.run(rows, source, choice)[0])
            numbers += [b["changes"] / b["minutes"], b["answered"] / b["cues"], b["false_starts"]]
        seen[path] = numbers
    columns = list(zip(*seen.values()))
    middle = [statistics.median(c) for c in columns]
    spread = [statistics.pstdev(c) or 1.0 for c in columns]
    return min(seen, key=lambda p: sum(((a - m) / s) ** 2 for a, m, s in zip(seen[p], middle, spread)))


def _band(ax, states, end, label):
    for state, start, stop in states:
        ax.axvspan(start, min(stop, end), color=STATE[state], lw=0)
    ax.set_yticks([])
    ax.set_ylabel(label, rotation=0, ha="right", va="center")
    for side in ax.spines.values():
        side.set_visible(False)


def _petals(ax, trace, end):
    times, values = zip(*trace["servo4"])
    percent = [(125 - v) / 0.7 for v in values]
    ax.step([*times, end], [*percent, percent[-1]], where="post", color=INK, lw=0.9)
    ax.set_ylim(0, 105)
    ax.set_yticks([0, 100], ["closed", "open"])
    ax.set_ylabel("lotus petals", rotation=0, ha="right", va="center", color=SOFT)
    ax.grid(axis="y", color=LINE, lw=0.6)
    ax.spines["left"].set_visible(False)


def _script(ax, plan, end):
    _band(ax, [(intended, a, b) for _, intended, a, b in plan], end, "Face shown")
    for emotion, intended, a, b in plan:
        name = READING.get(emotion, "nobody" if b - a > 3 else "")
        ax.text((a + b) / 2, 0.5, name, ha="center", va="center", fontsize=7.5, transform=ax.get_xaxis_transform(),
                color="white" if intended in ("ALERT", "SOOTHE") else INK)


def _readings(ax, steps, label):
    for s in steps:
        if s["label"]:
            ax.plot(s["t"], 0.5, "s", ms=3.1, mew=0, color=STATE[s["label"]])
    ax.set_ylim(0, 1)
    ax.set_yticks([])
    ax.set_ylabel(label, rotation=0, ha="right", va="center")
    ax.spines["left"].set_visible(False)


def _levels(ax, steps):
    for state in mapping.STATES:
        ax.plot([s["t"] for s in steps], [s[f"level_{state}"] for s in steps], color=STATE[state], lw=1.3)
    ax.axhline(1.296, color=SOFT, lw=0.7, ls=(0, (4, 3)))
    ax.axhline(1.0, color=SOFT, lw=0.7, ls=(0, (1, 2)))
    ax.set_yticks([])
    ax.set_ylabel("mood levels", rotation=0, ha="right", va="center", color=SOFT)
    ax.spines["left"].set_visible(False)


def _timeline(heights, width, height):
    fig, axes = plt.subplots(len(heights), 1, figsize=(width, height), sharex=True,
                             gridspec_kw={"height_ratios": heights, "hspace": 0.35})
    return fig, axes


def _finish(fig, axes, end, out):
    for ax in axes:
        ax.spines["bottom"].set_visible(False)
        ax.set_xlim(0, end)
        ax.yaxis.set_label_coords(-0.085, 0.5)
    axes[-1].set_xticks(range(0, int(end) + 1, 10))
    axes[-1].set_xlabel("seconds")
    keys = [plt.Line2D([], [], marker="s", ls="", ms=6, mew=0, color=c, label=n) for n, c in STATE.items()]
    fig.legend(handles=keys, loc="upper center", ncol=4, frameon=False, bbox_to_anchor=(0.55, 0.955), handletextpad=0.2,
               columnspacing=1.4)
    fig.savefig(out, bbox_inches="tight")
    plt.close(fig)


def visit(path, out, source="vit_shown", width=5.5):
    """Script, readings, and what the garden does with and without the pool."""
    rows = mapping.read_labels(path)
    end = rows[-1]["t"] + 0.1
    runs = {c: mapping.run(rows, source, c) for c in ("direct", "pool")}
    fig, axes = _timeline([1.1, 0.7, 0.7, 1.4, 1.5, 0.7, 1.4], width, 3.3)
    _script(axes[0], measure.phases(rows), end)
    _readings(axes[1], runs["direct"][0], "Classifier reads")
    _band(axes[2], measure.spans(runs["direct"][0]), end, "Garden acts on\nevery reading")
    _petals(axes[3], firmware.run("luminroot", runs["direct"][1], end), end)
    _levels(axes[4], runs["pool"][0])
    _band(axes[5], measure.spans(runs["pool"][0]), end, "Garden acts on\nthe mood")
    _petals(axes[6], firmware.run("luminroot", runs["pool"][1], end), end)
    _finish(fig, axes, end, out)


def two_readers(path, out, width=5.5):
    """The same visit through the ViT, with its label table put right, and through the small model."""
    rows = mapping.read_labels(path)
    end = rows[-1]["t"] + 0.1
    fig, axes = _timeline([1.1] + [0.7, 0.7, 1.4] * 2, width, 3.2)
    _script(axes[0], measure.phases(rows), end)
    for k, (source, name) in enumerate((("vit_boxes", "Large model"), ("tiny", "Small model"))):
        steps, packets = mapping.run(rows, source, "pool")
        _readings(axes[3 * k + 1], steps, f"{name} reads")
        _band(axes[3 * k + 2], measure.spans(steps), end, "Garden's mood")
        _petals(axes[3 * k + 3], firmware.run("luminroot", packets, end), end)
    _finish(fig, axes, end, out)


def tradeoff(rows, out, source="vit_shown", width=3.6):
    """Steadiness against answers. The three presets of the console are three points on one line."""
    rows = {r["mapping"]: r for r in rows if r["recogniser"] == source}
    names = {"direct": ("every reading", (0, 9), "center"), "vote": ("majority of 5", (8, 3), "left"),
             "leaky": ("leak only", (8, -9), "left"), "pool (safe)": ("safe", (-7, -3), "right"),
             "pool": ("mood layer", (-8, -3), "right"), "pool (dramatic)": ("dramatic", (-7, 2), "right")}
    fig, ax = plt.subplots(figsize=(width, 2.4))
    curve = [rows[k] for k in ("pool (safe)", "pool", "pool (dramatic)")]
    ax.plot([r["changes_per_min"] for r in curve], [r["answered"] * 100 for r in curve], color=STATE["BLOOM"], lw=1.2, zorder=1)
    for name, (text, offset, side) in names.items():
        r = rows[name]
        color = STATE["BLOOM"] if name.startswith("pool") else SOFT
        x, y = r["changes_per_min"], r["answered"] * 100
        ax.plot([r["changes_per_min_low"], r["changes_per_min_high"]], [y, y], color=color, lw=0.8, alpha=0.6, zorder=1)
        ax.plot([x, x], [r["answered_low"] * 100, r["answered_high"] * 100], color=color, lw=0.8, alpha=0.6, zorder=1)
        ax.plot(x, y, "o", ms=6.5 if name in ("pool", "direct") else 5, color=color, mec="white", mew=0.8, zorder=2)
        ax.annotate(text, (x, y), textcoords="offset points", xytext=offset, ha=side)
    ax.set_ylim(0, 100)
    ax.set_xlim(-5, 32)
    ax.set_xticks([0, 10, 20, 30])
    ax.set_xlabel("state changes per minute")
    ax.set_ylabel("expressions answered (%)")
    ax.grid(color=LINE, lw=0.5)
    ax.set_axisbelow(True)
    fig.savefig(out, bbox_inches="tight")
    plt.close(fig)


def tempers(rows, out, width=4.4):
    """What the presets do for each of the two models: a cause for moving, and moving without one."""
    look = {"vit_boxes": (SOFT, "large model"), "tiny": ("#257de0", "small model")}
    rows = {(r["recogniser"], r["mapping"]): r for r in rows}
    fig, ax = plt.subplots(figsize=(width, 2.7))
    for source, (color, name) in look.items():
        points = {c: (rows[source, c]["false_starts_per_min"], rows[source, c]["answered"] * 100) for c in (*PRESET, "direct")}
        ax.plot(*zip(*(points[c] for c in PRESET)), color=color, lw=1.4, zorder=1)
        for choice, (x, y) in points.items():
            r = rows[source, choice]
            span = dict(color=color, lw=0.8, alpha=0.5, zorder=1)
            ax.plot([r["false_starts_per_min_low"], r["false_starts_per_min_high"]], [y, y], **span)
            ax.plot([x, x], [r["answered_low"] * 100, r["answered_high"] * 100], **span)
            ax.plot(x, y, "o", ms=6, color="white" if choice == "direct" else color, mec=color if choice == "direct" else "white",
                    mew=1.2 if choice == "direct" else 0.8, zorder=2)
        ax.annotate(f"{name},\nevery reading", points["direct"], textcoords="offset points", xytext=(0, 8), ha="center")
        left = source == "tiny"
        ax.annotate(name.replace(" ", "\n"), points["pool (dramatic)"], textcoords="offset points",
                    xytext=(-5 if left else 5, 8), ha="right" if left else "left", fontweight="bold", color=color,
                    path_effects=[patheffects.withStroke(linewidth=3, foreground="white")])
    for choice in PRESET:
        r = rows["vit_boxes", choice]
        ax.annotate(PRESET[choice], (r["false_starts_per_min_high"], r["answered"] * 100), textcoords="offset points",
                    xytext=(4, -2.5), color=SOFT)
    ax.set_xlabel("unprompted gestures per minute")
    ax.set_ylabel("expressions answered (%)")
    ax.set_ylim(0, 100)
    ax.set_xlim(0, 12.5)
    ax.set_xticks([0, 2, 4, 6, 8, 10, 12])
    ax.grid(color=LINE, lw=0.5)
    ax.set_axisbelow(True)
    fig.savefig(out, bbox_inches="tight")
    plt.close(fig)


def sweep(rows, out, width=5.5):
    """How good does recognition have to be?"""
    look = {"direct": (SOFT, "every reading"), "vote": ("#257de0", "majority of 5"), "pool": (STATE["BLOOM"], "mood layer")}
    kinds = {"flicker": "Errors that flicker", "misread": "Errors that last (3.6 s on average)"}
    fig, axes = plt.subplots(1, 2, figsize=(width, 2.2), sharey=True, gridspec_kw={"wspace": 0.12})
    for ax, (kind, title) in zip(axes, kinds.items()):
        for choice, (color, name) in look.items():
            line = [r for r in rows if r["errors"] == kind and r["mapping"] == choice]
            x = [r["accuracy"] * 100 for r in line]
            ax.plot(x, [r["false_starts_per_min"] for r in line], color=color, lw=1.6, marker="o", ms=3.5, mec="white", mew=0.5,
                    label=name)
        ax.set_title(title, loc="left", fontsize=8)
        ax.set_xlabel("readings that are right (%)")
        ax.grid(color=LINE, lw=0.5)
    axes[0].set_ylabel("unprompted gestures per minute")
    axes[0].legend(frameon=False, loc="upper right")
    fig.savefig(out, bbox_inches="tight")
    plt.close(fig)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--results", default=os.path.join(HERE, "results"))
    parser.add_argument("--out", help="default: the results folder")
    parser.add_argument("--format", default="png")
    args = parser.parse_args()
    out = args.out or args.results
    os.makedirs(out, exist_ok=True)
    labels = os.path.join(args.results, "labels")
    visit(typical(labels, "vit_shown"), os.path.join(out, f"visit.{args.format}"))
    two_readers(typical(labels, "vit_boxes", "tiny"), os.path.join(out, f"two_readers.{args.format}"))
    behaviour = read(os.path.join(args.results, "behaviour.csv"))
    tradeoff(behaviour, os.path.join(out, f"tradeoff.{args.format}"))
    tempers(behaviour, os.path.join(out, f"tempers.{args.format}"))
    sweep(read(os.path.join(args.results, "noise.csv")), os.path.join(out, f"sweep.{args.format}"))


if __name__ == "__main__":
    main()
