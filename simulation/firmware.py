"""OSC packets to motion: the node sketches, compiled for this computer.

`arduino_host/` supplies just enough of the Arduino API. The sketches themselves
are compiled as they are in `esp32_firmware/node/`, so what comes out is what the
firmware would have written to its servo and motor pins.
"""

import collections
import os
import subprocess
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
BUILD = os.path.join(HERE, "build")
# There are two sketches for the lotus. Which of them ran at the show is not confirmed.
SKETCHES = {
    "luminroot": "esp32_firmware/node/sue/sue_fix/sue_fix.ino",            # the later one
    "luminroot_first": "esp32_firmware/node/sue/sue_main/sue_main.ino",    # the earlier one, with the eye on board
    "velcryn": "esp32_firmware/node/kait/kait_v2_en/kait_v2_en.ino",
    "sentivora_motors": "esp32_firmware/node/sylvie/sylvie_main/sylvie_main.ino",
    "sentivora_necks": "esp32_firmware/node/face_tracking/face_tracking.ino",
}
NETWORK_MS = 5          # one hop over the installation's own access point
UDP_QUEUE = 6           # ESP-IDF default, CONFIG_LWIP_UDP_RECVMBOX_SIZE


def build(node):
    """Compile a sketch if its program is missing or older than its sources."""
    host = os.path.join(HERE, "arduino_host")
    sources = [os.path.join(REPO, SKETCHES[node]), os.path.join(host, "node_main.cpp")]
    headers = [os.path.join(host, "include", h) for h in os.listdir(os.path.join(host, "include"))]
    program = os.path.splitext(os.path.join(BUILD, os.path.basename(SKETCHES[node])))[0]
    if not os.path.exists(program) or os.path.getmtime(program) < max(map(os.path.getmtime, sources + headers)):
        os.makedirs(BUILD, exist_ok=True)
        subprocess.run(["g++", "-std=gnu++17", "-O1", "-w", "-I", os.path.join(host, "include"), "-include", "Arduino.h",
                        "-x", "c++", *sources, "-o", program], check=True)
    return program


def run(node, packets, seconds, sketch=None):
    """Return {channel: [(seconds, value), ...]} for one node."""
    program = build(sketch or node)
    with tempfile.TemporaryDirectory() as tmp:
        listing, trace = os.path.join(tmp, "packets.txt"), os.path.join(tmp, "trace.csv")
        with open(listing, "w") as f:
            for p in packets:
                if p["node"] == node:
                    f.write(f"{p['t'] * 1000 + NETWORK_MS:.0f} {p['bytes'].hex()}\n")
        subprocess.run([program, listing, str(seconds * 1000), trace, str(UDP_QUEUE)], check=True)
        out = collections.defaultdict(list)
        with open(trace) as f:
            for line in f:
                ms, channel, value = line.rstrip("\n").split(",")
                out[channel].append((float(ms) / 1000.0, float(value)))
        return dict(out)


def value_at(series, t):
    """Value of a trace at time t; traces only list changes."""
    value = series[0][1]
    for when, v in series:
        if when > t:
            break
        value = v
    return value
