"""The ESP32-size network: 48 x 48 grey face in, three garden states out.

The garden can only do three things with a face, so the network has three
outputs instead of the seven emotions the ViT was trained on.
"""

import numpy as np
from torch import nn

INPUT = 48
INPUT_SCALE = 1 / 32.0       # the standardised crop is stored as int8 with this step
RIM = 8                      # pixels on each side that do not count for the brightness: they may be wall
WIDTHS = (12, 24, 32, 48, 64, 96)
STRIDES = (1, 2, 1, 2, 1)


def _conv(inputs, outputs, kernel, stride=1, groups=1):
    return [nn.Conv2d(inputs, outputs, kernel, stride, kernel // 2, groups=groups, bias=False),
            nn.BatchNorm2d(outputs), nn.ReLU(inplace=True)]


class TinyFace(nn.Module):
    """One 3x3 convolution, then depthwise and pointwise pairs, an average and one dense layer."""

    def __init__(self, widths=WIDTHS, strides=STRIDES, classes=3, dropout=0.15):
        super().__init__()
        self.widths = tuple(widths)
        layers = _conv(1, widths[0], 3, stride=2)
        for a, b, stride in zip(widths, widths[1:], strides):
            layers += _conv(a, a, 3, stride=stride, groups=a) + _conv(a, b, 1)
        self.features = nn.Sequential(*layers)
        self.dropout = nn.Dropout(dropout)
        self.classify = nn.Linear(widths[-1], classes)

    def forward(self, x):
        return self.classify(self.dropout(self.features(x).mean(dim=(2, 3))))


def cost(model):
    """(parameters, multiply-accumulates) of one prediction, batch norm folded into the convolutions."""
    macs, params = 0, 0
    size = INPUT
    for layer in model.features:
        if isinstance(layer, nn.Conv2d):
            size = (size + layer.stride[0] - 1) // layer.stride[0]
            weights = layer.weight.numel()
            params += weights + layer.out_channels
            macs += weights * size * size
    params += model.classify.weight.numel() + model.classify.bias.numel()
    macs += model.classify.weight.numel()
    return params, macs


def standardise(crops):
    """uint8 crops (n, 48, 48) to the int8 values the network reads."""
    x = crops.astype(np.float32)
    middle = x[:, RIM:-RIM, RIM:-RIM]
    mean = middle.mean(axis=(1, 2), keepdims=True)
    std = np.maximum(middle.std(axis=(1, 2), keepdims=True), 8.0)
    return np.clip(np.rint((x - mean) / std / INPUT_SCALE), -127, 127).astype(np.int8)
