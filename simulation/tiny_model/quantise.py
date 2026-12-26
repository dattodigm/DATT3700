"""Turn the trained network into 8-bit integers and write them as a C header.

    python -m simulation.tiny_model.quantise --model tiny_face.pt --faces faces.npz

Weights get one scale per output channel. Activations are what is left after a
ReLU, so they are stored as 0..255 with one scale per layer, taken from training
faces. The result is tiny_face/tiny_face_weights.h. tiny_face_samples.h holds a
few generated faces and this computer's answers, to check a board against.
"""

import argparse
import os

import numpy as np
import torch
from torch import nn

from .model import INPUT, INPUT_SCALE, TinyFace, cost, standardise
from .runtime import SOURCE, TinyModel
from .train import VALIDATION_ACTORS, augment, balanced_accuracy, centre, tensor

SHIFT_MAX = 46


def folded(model):
    """[(kind, stride, weight, bias)] with batch norm multiplied into the convolutions."""
    out, layers = [], list(model.features)
    for conv, norm in zip(layers[0::3], layers[1::3]):
        assert isinstance(conv, nn.Conv2d) and isinstance(norm, nn.BatchNorm2d)
        gain = norm.weight / torch.sqrt(norm.running_var + norm.eps)
        kind = "FIRST" if conv.in_channels == 1 else "DEPTHWISE" if conv.groups > 1 else "POINTWISE"
        out.append((kind, conv.stride[0], (conv.weight * gain[:, None, None, None]).detach().numpy(),
                    (norm.bias - norm.running_mean * gain).detach().numpy()))
    return out


def ranges(model, x, percentile=99.95):
    """Largest activation of every layer, ignoring the last few outliers."""
    tops, value = [], x
    with torch.no_grad():
        for layer in model.features:
            value = layer(value)
            if isinstance(layer, nn.ReLU):
                sample = value.flatten()[:: max(1, value.numel() // 2_000_000)]
                tops.append(float(np.percentile(sample.numpy(), percentile)))
    return tops


def fixed_point(ratio):
    """ratio as multiplier / 2**shift with a 31-bit multiplier."""
    mantissa, exponent = np.frexp(ratio)
    multiplier = np.rint(mantissa * 2 ** 31).astype(np.int64)
    shift = 31 - exponent
    over = multiplier == 2 ** 31
    multiplier[over] //= 2
    shift[over] -= 1
    assert shift.max() <= SHIFT_MAX and shift.min() >= 1
    return multiplier, shift


def _array(kind, name, values):
    values = [str(int(v)) for v in np.asarray(values).ravel()]
    lines, line = [], " "
    for v in values:
        if len(line) + len(v) + 2 > 118:
            lines.append(line)
            line = " "
        line += f" {v},"
    lines.append(line)
    return f"static const {kind} {name}[{len(values)}] = {{\n" + "\n".join(lines) + "\n};\n"


def header(model, x):
    tops = ranges(model, x)
    layers = folded(model)
    arrays, table = [], []
    scale_in, size, largest = INPUT_SCALE, INPUT, 0
    for i, ((kind, stride, weight, bias), top) in enumerate(zip(layers, tops)):
        outputs = weight.shape[0]
        inputs = 1 if kind == "FIRST" else outputs if kind == "DEPTHWISE" else weight.shape[1]
        scale_out = top / 255.0
        scale_w = np.maximum(np.abs(weight).reshape(outputs, -1).max(axis=1), 1e-6) / 127.0
        q = np.clip(np.rint(weight / scale_w[:, None, None, None]), -127, 127).astype(np.int8)
        # Depthwise weights are stored tap by tap, so the inner loop runs over channels.
        q = q.reshape(outputs, 9).T if kind == "DEPTHWISE" else q.reshape(outputs, -1)
        multiplier, shift = fixed_point(scale_in * scale_w / scale_out)
        arrays += [_array("int8_t", f"w{i}", q), _array("int32_t", f"b{i}", np.rint(bias / (scale_in * scale_w))),
                   _array("int32_t", f"m{i}", np.minimum(multiplier, 2 ** 31 - 1)), _array("uint8_t", f"s{i}", shift)]
        table.append(f"  {{TINY_{kind}, {stride}, {inputs}, {outputs}, w{i}, b{i}, m{i}, s{i}}},")
        size = (size + stride - 1) // stride
        largest = max(largest, size * size * outputs)
        scale_in = scale_out
    weight = model.classify.weight.detach().numpy()
    bias = model.classify.bias.detach().numpy()
    scale_w = np.abs(weight).max() / 127.0
    dense_scale = scale_in * scale_w / (size * size)
    parameters, macs = cost(model)
    return "\n".join([
        "/* Written by simulation/tiny_model/quantise.py. Do not edit.",
        " *",
        f" * {parameters} parameters, {macs} multiply-accumulates per face.",
        " * Trained on CREMA-D (Cao et al. 2014, Open Database License) and on the generated",
        " * faces of EmoNet-Face (LAION, CC BY 4.0). */",
        "#ifndef TINY_FACE_WEIGHTS_H", "#define TINY_FACE_WEIGHTS_H", "", "#include <stdint.h>", "",
        "enum { TINY_FIRST, TINY_DEPTHWISE, TINY_POINTWISE };", "",
        "typedef struct {", "  uint8_t kind, stride;", "  uint16_t inputs, outputs;", "  const int8_t *weights;",
        "  const int32_t *bias, *multiplier;", "  const uint8_t *shift;", "} tiny_layer;", "",
        f"#define TINY_FACE_LAYERS {len(layers)}",
        f"#define TINY_FACE_BUFFER {largest}",
        f"#define TINY_FACE_CHANNELS {max(m for m in model.widths)}",
        f"#define TINY_FACE_INPUT_STEPS {1 / INPUT_SCALE:.1f}f",
        f"#define TINY_FACE_DENSE_SCALE {dense_scale:.9e}f", "",
        *arrays,
        _array("int8_t", "tiny_dense_weights", np.clip(np.rint(weight / scale_w), -127, 127)),
        _array("int32_t", "tiny_dense_bias", np.rint(bias / dense_scale)),
        "static const tiny_layer tiny_layers[TINY_FACE_LAYERS] = {", *table, "};", "", "#endif", ""])


def samples(faces, answers):
    """Faces and answers (in thousandths) for the sketch and the emulator."""
    return "\n".join([
        "/* Written by simulation/tiny_model/quantise.py. Do not edit.",
        " *",
        " * Computer-generated faces from EmoNet-Face (LAION, CC BY 4.0), cut out and evened out. */",
        "#ifndef TINY_FACE_SAMPLES_H", "#define TINY_FACE_SAMPLES_H", "", "#include <stdint.h>", "",
        f"#define TINY_FACE_SAMPLES {len(faces)}", "",
        f"static const int8_t tiny_face_samples[{len(faces)}][{INPUT * INPUT}] = {{",
        *("  {" + ", ".join(str(int(v)) for v in f.ravel()) + "}," for f in faces), "};", "",
        f"static const int16_t tiny_face_expected[{len(faces)}][3] = {{",
        *("  {" + ", ".join(str(int(v * 1000 + 0.5)) for v in a) + "}," for a in answers), "};", "", "#endif", ""])


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--model", required=True)
    parser.add_argument("--faces", required=True)
    args = parser.parse_args()

    saved = torch.load(args.model, weights_only=True)
    model = TinyFace(saved["widths"])
    model.load_state_dict(saved["state"])
    model.eval()
    data = np.load(args.faces)
    x, y, who = data["x"], data["y"], data["who"]
    held_out = np.isin(who, list(VALIDATION_ACTORS))
    rng = np.random.default_rng(1)
    sample = rng.choice(np.flatnonzero(~held_out), 3000, replace=False)
    with open(os.path.join(SOURCE, "tiny_face_weights.h"), "w") as f:
        f.write(header(model, tensor(np.concatenate([centre(x[sample[:1500]]), augment(x[sample[1500:]], rng)]))))

    faces = tensor(centre(x[held_out]))
    with torch.no_grad():
        before = torch.cat([model(b) for b in faces.split(512)]).softmax(1).numpy()
    tiny = TinyModel()
    after = np.stack([tiny.run(f) for f in np.rint(faces[:, 0].numpy() / INPUT_SCALE).astype(np.int8)])
    print("held-out actors, balanced accuracy: float %.3f, int8 %.3f; same answer on %.1f%% of %d faces" % (
        balanced_accuracy(before, y[held_out]), balanced_accuracy(after, y[held_out]),
        100 * (before.argmax(1) == after.argmax(1)).mean(), held_out.sum()))

    generated = np.concatenate([rng.choice(np.flatnonzero((who < 0) & (y == k)), 2, replace=False) for k in range(3)])
    faces = standardise(centre(x[generated]))
    with open(os.path.join(SOURCE, "tiny_face_samples.h"), "w") as f:
        f.write(samples(faces, [tiny.run(face) for face in faces]))


if __name__ == "__main__":
    main()
