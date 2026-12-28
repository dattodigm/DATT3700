"""What a visit looked like from the outside.

Every function returns plain counts and seconds for one visit. `rates` adds them
up over visits, so that a long visit weighs more than a short one, and
`interval` repeats that sum over resampled actors for a 95 % interval.
"""

import itertools
import statistics

import numpy as np

STRONG = ("BLOOM", "ALERT")
SHORT = 2.0          # the lotus needs 1.2 s from one end to the other; a state shorter than this shows as a twitch
GRACE = 1.8          # an answer to an expression may still arrive this long after it ended (three pool steps)
ENDS = (55, 62, 70, 78, 115, 118, 120, 125)     # angles where a movement of the lotus is meant to turn or stop


def phases(rows):
    """[(emotion, intended, start, end)] of one visit."""
    out = []
    for (emotion, intended), group in itertools.groupby(rows, key=lambda r: (r["phase"], r["intended"])):
        group = list(group)
        out.append((emotion, intended, group[0]["t"], group[-1]["t"] + 0.1))
    return out


def spans(steps):
    """[(state, start, end)]; the last one ends with the visit."""
    out = []
    for state, group in itertools.groupby(steps, key=lambda s: s["state"]):
        out.append([state, next(group)["t"], None])
    for a, b in zip(out, out[1:]):
        a[2] = b[1]
    out[-1][2] = steps[-1]["t"] + 0.6
    return out


def behaviour(rows, steps):
    """Steadiness, answers to the six expressions, and gestures nobody asked for."""
    plan = phases(rows)
    begin, end = plan[1][2], plan[-1][2]
    states = spans(steps)
    inside = [s for s in states if s[1] >= begin and s[1] < end]
    out = {
        "minutes": (end - begin) / 60.0,
        "changes": len(inside),
        "short": sum(1 for s in inside if s[2] - s[1] < SHORT),
        "cues": 0, "answered": 0, "opposite": 0, "delays": [], "calm_minutes": 0.0, "false_starts": 0, "carry": [],
        "shown": [],
    }
    for emotion, intended, start, stop in plan[1:-1]:
        if intended not in STRONG:
            out["calm_minutes"] += (stop - start - GRACE) / 60.0
            started = [s for s in inside if s[0] in STRONG and start + GRACE <= s[1] < stop]
            out["false_starts"] += len(started)
            out["shown"].append((emotion, started[0][0] if started else "none"))
            continue
        out["cues"] += 1
        during = [s for s in states if s[1] < stop + GRACE and s[2] > start and s[0] in STRONG]
        right = [s for s in during if s[0] == intended]
        entered = [s for s in during if s[1] >= start]
        if right:
            out["answered"] += 1
            out["carry"].append(max(0.0, right[-1][2] - stop))
            if right[0][1] >= start:                    # not still there from the cue before
                out["delays"].append(right[0][1] - start)
        out["opposite"] += any(s[0] != intended for s in entered)
        out["shown"].append((emotion, "right" if right else entered[0][0] if entered else "none"))
    return out


def petals(trace, seconds):
    """Luminroot's servo: how far it travels, how often it turns, and how many turns come too early."""
    values = [v for _, v in trace.get("servo4", [])]
    turns = [b for a, b, c in zip(values, values[1:], values[2:]) if (b - a) * (c - b) < 0]
    return {"seconds": seconds, "travel": sum(abs(b - a) for a, b in zip(values, values[1:])), "turns": len(turns),
            "early": sum(1 for v in turns if v not in ENDS)}


def queue(node, trace, packets, steps, seconds):
    """How old a node's commands are when it reads them, and how long it acts on an old state."""
    sent = [p for p in packets if p["node"] == node]
    read = [(when, int(i)) for when, i in trace.get("udp_read", [])]
    ages = [when - sent[i]["t"] for when, i in read if sent[i]["address"] != "/auto"]

    def state_at(t):
        current = None
        for s in steps:
            if s["t"] > t:
                break
            current = s["state"]
        return current

    stale = 0
    grid = np.arange(0.6, seconds, 0.1)
    for t in grid:
        done = [i for when, i in read if when <= t]
        last = done[-1] if done else None
        if last is not None and sent[last]["address"] != "/auto" and state_at(sent[last]["t"]) != state_at(t):
            stale += 1
    return {"ages": ages, "commands": sum(p["address"] != "/auto" for p in sent),
            "dropped": len(trace.get("udp_dropped", [])), "stale_seconds": stale * 0.1, "seconds": seconds}


def rates(visits):
    """One number per question from a list of `behaviour` results."""
    def total(key):
        return sum(v[key] for v in visits)

    delays = [d for v in visits for d in v["delays"]]
    carry = [c for v in visits for c in v["carry"]]
    return {
        "changes_per_min": total("changes") / total("minutes"),
        "short_per_min": total("short") / total("minutes"),
        "answered": total("answered") / total("cues"),
        "opposite": total("opposite") / total("cues"),
        "delay_s": statistics.median(delays) if delays else float("nan"),
        "false_starts_per_min": total("false_starts") / total("calm_minutes"),
        "carry_s": statistics.median(carry) if carry else float("nan"),
    }


def motion(visits):
    """The same for `petals` and `queue` results, given as [(petals, queue of Velcryn), ...]."""
    minutes = sum(p["seconds"] for p, _ in visits) / 60.0
    ages = [a for _, q in visits for a in q["ages"]]
    commands = sum(q["commands"] for _, q in visits)
    return {
        "petal_travel_deg_per_min": sum(p["travel"] for p, _ in visits) / minutes,
        "petal_turns_per_min": sum(p["turns"] for p, _ in visits) / minutes,
        "petal_turns_early": sum(p["early"] for p, _ in visits) / sum(p["turns"] for p, _ in visits),
        "velcryn_commands_per_min": commands / minutes,
        "velcryn_dropped": sum(q["dropped"] for _, q in visits) / commands,
        "velcryn_age_median_s": statistics.median(ages),
        "velcryn_age_p90_s": float(np.percentile(ages, 90)),
        "velcryn_stale": sum(q["stale_seconds"] for _, q in visits) / sum(q["seconds"] for _, q in visits),
    }


def interval(by_actor, summarise, rounds=1000, seed=0):
    """95 % interval of each number, resampling whole actors."""
    rng = np.random.default_rng(seed)
    actors = list(by_actor)
    drawn = []
    for _ in range(rounds):
        pick = rng.choice(len(actors), len(actors))
        drawn.append(summarise([v for k in pick for v in by_actor[actors[k]]]))
    return {key: tuple(np.nanpercentile([d[key] for d in drawn], (2.5, 97.5))) for key in drawn[0]}
