# The Garden's Response

**机械花朵交互式 AI 艺术装置 · Interactive AI Flower Installation**

[完整案例（中文）](./docs/PORTFOLIO_ZH.md) · [Full case study (English)](./docs/PORTFOLIO_EN.md) · [控制面板在线演示](https://esp32garden.saikoro.me/) · [EyeSeed 眼睛预览器](https://dattodigm.github.io/EyeSeed/)

一座会回应观众的机械花园。摄像头看到人脸和表情，Python 主机把它们转译成“花的情绪”，再通过 WiFi 驱动多个 ESP32 花朵节点：花瓣开合、花头转向、屏幕上的眼睛看向你。

> *A kinetic flower installation that watches back. A Python host reads visitors' faces and expressions, turns them into "flower emotions", and drives a network of ESP32 flowers over OSC/WiFi.*

York University **DATT 3700: Collaborative Project Development** 小组作品，入选并展出于 [YES!! Year End Showcase（InterAccess × York Digital Media, 2026）](https://dmgallery.apps01.yorku.ca/yes-year-end-showcase/)。

| Sue 节点：花瓣与眼睛控制 | Face Tracking 节点：四组云台舵机 |
|---|---|
| ![Sue control panel](docs/images/dashboard-sue.png) | ![Face tracking control panel](docs/images/dashboard-face-tracking.png) |

*控制面板截图，拍摄时没有连接硬件。*

## 它如何工作

```mermaid
flowchart LR
    Cam["摄像头"] --> Track["人脸追踪<br/>OpenCV，多人面积加权中心"]
    Cam --> Emo["表情识别<br/>ViT / DeepFace"]
    Emo --> React["Emotion Reactor<br/>有损积分 + 状态机"]
    Track --> OSC["OSC over WiFi"]
    React --> OSC
    Panel["Web 控制面板"] --> OSC
    OSC --> Nodes["ESP32 花朵节点"]
```

| 花朵节点 | 身体 | 固件 |
|---|---|---|
| Sylvie | 双直流电机、RGB LED；主节点兼 WiFi 热点 | [`sylvie_main`](esp32_firmware/node/sylvie/sylvie_main/sylvie_main.ino)、[`sylvie_client`](esp32_firmware/node/sylvie/sylvie_client/sylvie_client.ino) |
| Kait | 单直流电机，多种运动模式 | [`kait_v2_en`](esp32_firmware/node/kait/kait_v2_en/kait_v2_en.ino) |
| Sue | 舵机花瓣 + GC9A01 圆屏眼睛 | [`sue_main`](esp32_firmware/node/sue/sue_main/sue_main.ino) |
| Face Tracking | 8 个舵机，四朵花的水平/俯仰转向 | [`face_tracking`](esp32_firmware/node/face_tracking/face_tracking.ino) |
| Eye Anime | GC9D01 屏幕眼睛动画 | [`gc9d01_eye`](esp32_firmware/node/gc9d01_eye/) |

三个值得一看的设计：

- **有损积分的情绪反应器**（[`emotion_reactor.py`](python_host/vision/emotion_reactor.py)）：表情识别逐帧跳动，直接驱动电机会抽搐。这里让每种情绪不断累积又不断衰减，越过阈值才切换状态，花因此有了“惯性”。
- **面积加权的多人追踪**（[`face_tracker.py`](python_host/vision/face_tracker.py)）：多位观众同时入镜时，花朵朝向人群的视觉重心，而不是在人脸之间来回跳。
- **主机与花朵解耦**：展览第二天，藏在箱子里的笔记本过热关机。换上备用 MacBook 重新启动主机程序即可继续，节点无需重刷或重新接线。

## 体验与运行

### 不装任何东西

- [控制面板在线演示](https://esp32garden.saikoro.me/)：Next.js 展示版，使用模拟数据，不连接摄像头或硬件。源码在 [`v0/kaminodice-06183338`](https://github.com/dattodigm/DATT3700/tree/v0/kaminodice-06183338) 分支。
- [EyeSeed](https://dattodigm.github.io/EyeSeed/)：在浏览器里预览花朵屏幕上的眼睛。

### 在本地运行控制面板

需要 Python 3.10 或以上，没有花朵硬件也能打开。

```bash
git clone https://github.com/dattodigm/DATT3700.git
cd DATT3700
python -m pip install -r python_host/requirements.txt
python -m python_host.main --port 15000
```

打开 <http://127.0.0.1:15000>，点击 **Start** 启动摄像头即可看到人脸追踪。摄像头默认关闭。

表情识别是可选项，需要额外安装依赖并下载模型：

```bash
python -m pip install -r python_host/requirements-ml.txt
python -m python_host.bootstrap_ml_models --verify-vit-local
```

### 连接花朵

1. 用 Arduino IDE 把上表中的固件烧录到对应的 ESP32。Arduino IDE 要求文件夹与 `.ino` 同名，打开 Eye Anime 固件前请先把本地的 `gc9d01_eye` 文件夹改名为 `5.Animated_Eye12`。
2. 先给 `sylvie_main` 上电，它会建立 `F7OWER` 热点，其他节点会自动加入。
3. 让电脑连接 `F7OWER`，在面板中点击 **Scan Auto** 发现节点。
4. 在 **Emotion Routing Targets** 中勾选要响应情绪的花。

主机参数和 API 见 [`python_host/README.md`](python_host/README.md)。

## 仓库导览

| 路径 | 内容 |
|---|---|
| [`python_host/`](python_host/) | 主机程序：视觉、情绪反应器、OSC 通信、Web 面板、测试 |
| [`esp32_firmware/node/`](esp32_firmware/node/) | 展览使用的节点固件 |
| [`esp32_firmware/original/`](esp32_firmware/original/) | 队友的原始固件与早期版本，保留作来源参考 |
| [`esp32_firmware/refactor_example/`](esp32_firmware/refactor_example/) | 早期固件抽象实验 |
| [`tools/`](tools/) | 图片序列转 RGB565 头文件、动画预览、键盘 OSC 调试 |
| [`docs/`](docs/) | 中英文完整案例；`deprecated/` 为旧课程文档 |

## 团队与致谢

Emma Su、Huanrui Cao、Kaitlyn Ly、Sawsan Al Sharafa、Xiwei Ma。

个人分工与技术细节见完整案例的[“我的职责”](./docs/PORTFOLIO_ZH.md#我的职责)。

- ViT 表情识别参考 [yst002/EmotionDetector_deployment](https://github.com/yst002/EmotionDetector_deployment)，权重来自 [yst007/vit-emotion](https://huggingface.co/yst007/vit-emotion)
- 眼睛动画改编自 [Adafruit Uncanny Eyes](https://github.com/adafruit/Uncanny_Eyes) 与 [Bodmer/TFT_eSPI](https://github.com/Bodmer/TFT_eSPI)
- 屏幕驱动移植：[Arduino_GC9D01_Driver_TFT_eSPI_Lvgl](https://github.com/dattodigm/Arduino_GC9D01_Driver_TFT_eSPI_Lvgl)

[MIT License](LICENSE)
