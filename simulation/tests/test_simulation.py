"""Checks of the replay that need no videos and no model weights."""

import os
import re
import shutil

import numpy as np
import pytest

from simulation import firmware, mapping, measure
from simulation.tiny_model.runtime import SIZE, SOURCE, TinyModel

compiled = pytest.mark.skipif(not (shutil.which("g++") and shutil.which("gcc")), reason="needs gcc and g++")


def visit(*plan):
    """Label rows of a visit, ten a second, from (expression, intended state, seconds)."""
    rows = []
    for emotion, intended, seconds in plan:
        for _ in range(int(seconds * 10)):
            here = emotion != "none"
            rows.append({"t": round(len(rows) / 10, 1), "phase": emotion, "intended": intended, "face": float(here),
                         "x": 0.5, "y": 0.5, "w": 200.0})
    return rows


SMILE = visit(("none", "REST", 2), ("neutral", "SOOTHE", 6), ("happy", "BLOOM", 6), ("neutral", "SOOTHE", 14),
              ("none", "REST", 6))


def test_pool_answers_a_smile_and_lets_go_of_it():
    steps, _ = mapping.run(SMILE, "script", "pool")
    states = measure.spans(steps)
    assert [s[0] for s in states] == ["REST", "SOOTHE", "BLOOM", "SOOTHE", "REST"]
    bloom = states[2]
    assert 8.0 < bloom[1] < 10.0          # within three pool steps of the smile
    assert bloom[2] > 14.0 + 3.0          # and still there some seconds after it


def test_pool_ignores_a_flicker_that_every_reading_follows():
    rows = [dict(r, said="ALERT" if 50 <= i < 56 else r["intended"]) for i, r in enumerate(SMILE)]
    states = {c: {s["state"] for s in mapping.run(rows, "script", c)[0] if s["t"] < 8} for c in ("direct", "pool")}
    assert "ALERT" in states["direct"]
    assert "ALERT" not in states["pool"]


def test_made_up_errors_have_the_accuracy_asked_for():
    rows = visit(("neutral", "SOOTHE", 3000))
    for run in (None, 6):
        said = [r["said"] for r in mapping.with_errors(rows, 0.7, run)][::6]
        assert said.count("SOOTHE") / len(said) == pytest.approx(0.7, abs=0.04)


def test_behaviour_counts_answers_and_unprompted_gestures():
    def steps(**spells):
        times = [round(0.6 * k, 1) for k in range(1, 56)]
        return [{"t": t, "state": next((s for s, (a, b) in spells.items() if a <= t < b), "SOOTHE")} for t in times]

    calm = measure.behaviour(SMILE, steps(BLOOM=(9.6, 15.6)))
    assert (calm["cues"], calm["answered"], calm["opposite"], calm["false_starts"]) == (1, 1, 0, 0)
    nervous = measure.behaviour(SMILE, steps(ALERT=(4.8, 6.6), BLOOM=(9.6, 15.6)))
    assert (nervous["answered"], nervous["short"], nervous["false_starts"]) == (1, 1, 1)
    wrong = measure.behaviour(SMILE, steps(ALERT=(9.6, 15.6)))
    assert (wrong["answered"], wrong["opposite"]) == (0, 1)


@compiled
def test_lotus_firmware_opens_for_bloom_and_closes_at_rest():
    _, packets = mapping.run(SMILE, "script", "pool")
    trace = firmware.run("luminroot", packets, 34.0)["servo4"]
    assert firmware.value_at(trace, 13.5) == 55        # PETAL_OPEN_ANGLE
    assert firmware.value_at(trace, 33.9) == 125       # PETAL_CLOSED_ANGLE


@compiled
def test_small_model_gives_the_answers_it_was_shipped_with():
    text = open(os.path.join(SOURCE, "tiny_face_samples.h")).read()
    tables = [np.array([[int(v) for v in row.split(",") if v.strip()] for row in re.findall(r"\{([-\d, ]+)\}", part)])
              for part in text.split("static const")[1:]]
    faces, expected = tables[0].reshape(-1, SIZE, SIZE), tables[1]
    tiny = TinyModel()
    assert np.abs([tiny.run(f) * 1000 for f in faces] - expected).max() <= 1


@compiled
def test_crop_ignores_the_wall_behind_the_face():
    y, x = np.mgrid[:SIZE, :SIZE]
    face = (110 + 40 * np.sin(x / 5.0) * np.cos(y / 7.0)).astype(np.uint8)
    corner = np.hypot(x - SIZE / 2, y - SIZE / 2) > 27
    dark, bright = np.where(corner, 10, face).astype(np.uint8), np.where(corner, 250, face).astype(np.uint8)
    tiny = TinyModel()
    a, b = (tiny.crop(image, (0, 0, SIZE, SIZE)) for image in (dark, bright))
    assert np.array_equal(a[~corner], b[~corner])


@compiled
def test_crop_matches_the_one_used_in_training():
    pytest.importorskip("torch")
    from simulation.tiny_model.model import standardise
    faces = np.random.default_rng(0).integers(0, 256, (8, SIZE, SIZE), np.uint8)
    tiny = TinyModel()
    assert np.array_equal([tiny.crop(f, (0, 0, SIZE, SIZE)) for f in faces], standardise(faces))
