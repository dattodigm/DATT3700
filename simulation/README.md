# 回放：装置拆了，也能看花怎么反应

装置展览后已经拆除，当时也没有存日志。这个文件夹把原来的源码重新跑一遍，记录从“看见一张脸”到“花瓣怎么动”的每一步。它只覆盖识别、映射、动作这一段，不模拟外形和物理，不是数字孪生。

| 环节 | 回放里用的东西 |
|---|---|
| 参观者 | 用公开数据集 RAVDESS 的演员片段编排的 48 段参观，24 位演员各来两次，共 42 分钟；再加上昏暗、噪点、走动和远近变化，模仿藏在木箱里的摄像头（`visits.py`） |
| 找脸、认表情 | `python_host` 里的 `FaceTracker` 和 `ViTEmotionDetector`，原样调用（`recognise.py`） |
| 情绪积分池 | `EmotionReactor`，原样调用，只把时钟换成虚拟时钟（`mapping.py`） |
| 网络 | `OSCSender` 编码出的 UDP 包，延迟和接收队列长度按 ESP-IDF 默认值 |
| 固件 | `esp32_firmware/node/` 里的 `.ino`，一行不改，配上 `arduino_host/` 的替身头文件编译成电脑程序，记下每一次舵机和电机写入（`firmware.py`） |

## 运行

```bash
pip install -r python_host/requirements.txt matplotlib
python -m simulation.replay       # 用 results/labels/ 里存好的识别结果，约 1 分钟，需要 gcc 和 g++
python -m simulation.figures
python -m pytest simulation/tests
```

从视频重新识别一遍，需要 [RAVDESS](https://zenodo.org/records/1188976) 的 speech 视频和 [yst007/vit-emotion](https://huggingface.co/yst007/vit-emotion) 权重，4 核 CPU 上约 1 小时：

```bash
pip install -r python_host/requirements-ml.txt
python -m simulation.recognise --ravdess RAVDESS文件夹 --vit 权重文件夹 --tiny
```

## 结果

下图是一段参观，取各项指标最接近中位数的那一段，不是挑出来的好看例子。上半部分每次识别都直接触发动作，下半部分经过情绪积分池。

![一段参观](results/visit.png)

| 花按什么行动 | 状态变化（次/分钟） | 不足 2 秒的状态（次/分钟） | 答对的表情 | 无故动作（次/分钟） |
|---|---|---|---|---|
| 每次识别都直接触发 | 24.9 [21.5, 28.3] | 17.4 | 77% [70, 83] | 9.5 [7.2, 12.1] |
| 最近五次里的多数 | 9.9 [8.2, 11.5] | 4.0 | 54% [47, 62] | 3.9 [2.4, 5.6] |
| 只有泄漏，没有双阈值 | 7.5 [6.1, 8.9] | 2.5 | 36% [30, 42] | 3.4 [2.2, 4.9] |
| 情绪积分池，safe | 3.3 [2.9, 3.7] | 0.1 | 42% [36, 49] | 1.6 [1.0, 2.3] |
| **情绪积分池，balanced（展出时的默认值）** | **4.3** [3.7, 4.9] | **0.2** | **56%** [49, 62] | **2.4** [1.6, 3.1] |
| 情绪积分池，dramatic | 5.0 [4.4, 5.5] | 0.4 | 68% [62, 76] | 2.9 [2.2, 3.6] |

这张表用展出时的识别结果，标签表的错误保留在里面。

- **答对**：花在表情结束前，或结束后 1.8 秒内，进入了该有的状态。
- **无故动作**：面前是平静或难过的脸，花却开始 BLOOM 或 ALERT。
- 方括号是 95% 区间，按演员重抽样得到。全部数字在 `results/*.csv`。

## 回放找出的三个问题

1. **ViT 的标签表最后三项顺序错了。** 从接入 ViT 起，neutral 被读成 sad，sad 被读成 surprise，surprise 被读成 neutral。这个顺序和[参考实现](https://github.com/yst002/EmotionDetector_deployment)的示例程序一样，而它的训练代码按字母顺序编号。回放里 73% 的识别结果名字是错的，但 neutral 和 sad 都对应 SOOTHE，所以花的状态只有 8% 的时间不同，看花看不出来。`python_host/vision/vit_emotion.py` 已改正。
2. **莲花的呼吸总被打断。** 平静时主机每 1.8 秒轮流发 `soothe` 和 `calm`，固件每收到一次就从头开始呼吸。`sue_fix` 开合一次要 2.4 秒，所以将近一半的呼吸里，花瓣还开着四分之一就又往回张开。`sue_main` 一次要 4.2 秒，花瓣只在 61% 到 78% 之间来回。回放用的是 `sue_fix`，展出时烧的是哪一份还没有确认。尚未修改。
3. **Velcryn 的命令会排队。** 它播放动作时不收新命令，一半命令晚 3 秒以上才执行。尚未修改。

## 能放进 ESP32 的小模型

花园只会做三件事，所以小模型只有三个输出：BLOOM、ALERT、SOOTHE。

| | ViT（标签表改正后） | 小模型 |
|---|---|---|
| 参数 | 85,804,039 | 14,283 |
| 权重大小 | 约 343 MB | 18 KB |
| 单次识别的正确率，三种状态平均 | 55% [52, 57] | 53% [50, 57] |
| balanced 下答对的表情 | 62% | 59% |
| balanced 下无故动作（次/分钟） | 2.5 | 1.0 |

答对的比例相差 3 个百分点，95% 区间是 −12 到 +5，分不出高下；无故动作少 1.6 次，区间是 0.8 到 2.4，小模型更安静。在模拟的 ESP32 上，6 张测试脸的答案与电脑上一致，每张脸 1,140 万条指令，240 MHz 下最快约 48 毫秒，运行时占约 30 KB 内存。

- `tiny_model/tiny_face/` 是纯 C 代码和一个 Arduino 示例 `tiny_face.ino`。示例会核对 6 张脸的答案，并打印真实板子上每张脸的耗时。
- `tiny_model/emulator/` 是 ESP-IDF 工程，用来在 QEMU 模拟的 ESP32 上做同样的核对。
- 训练：`prepare.py`、`train.py`、`quantise.py`，没有显卡也能跑，4 核 CPU 上约 7 分钟。

![两个模型看同一段参观](results/two_readers.png)

## 这里看不出什么

- 参观者是演员，“该有的反应”由脚本规定。真实观众的表情更淡，也更爱动。
- 摄像头画面的昏暗程度是估计的。换成明亮的原始片段，结论不变。
- 记录的是发给舵机和电机的指令，不是花瓣真实的位置。
- 小模型还没有在真实板子上计时，找脸也还在电脑上做。
- 小模型的训练数据参照回放结果调整过两次，所以这里的回放不是对它的盲测。

## 数据来源

- 回放：RAVDESS，Livingstone 与 Russo，2018，[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)。这里只存识别分数，不存画面；`results/labels/` 按同一许可发布，不可商用。
- 训练：[CREMA-D](https://github.com/CheyneyComputerScience/CREMA-D)，Cao 等，2014，Open Database License；[EmoNet-Face Big](https://huggingface.co/datasets/laion/emonet-face-big)，LAION，2025，CC BY 4.0，全部是电脑生成的脸。`tiny_face_samples.h` 里的 6 张脸来自后者。
