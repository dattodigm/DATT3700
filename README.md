# The Garden's Response

**会回应观众的机械花园** · Interactive kinetic flower installation, 2026

[互动主页](https://esp32garden.saikoro.me/) · [在线控制台](https://esp32garden.saikoro.me/console) · [完整案例](docs/PORTFOLIO_ZH.md) · [Case study (English)](docs/PORTFOLIO_EN.md)

![The Garden's Response 展览现场](public/media/01_installation_wide.webp)

摄像头捕捉观众的人脸和表情，Python 主机把它们转译为“花的情绪”，再通过 WiFi 驱动由 ESP32 控制的机械花：花瓣开合，花头转向，圆屏上的眼睛随人移动。

*A Python host reads visitors' faces and expressions, turns them into "flower emotions", and drives ESP32-powered flowers over OSC/WiFi.*

York University DATT 3700 小组作品，入选 [YES!! Year End Showcase](https://dmgallery.apps01.yorku.ca/yes-year-end-showcase/)（InterAccess × York Digital Media, 2026）。

## 系统概览

```mermaid
flowchart LR
    Cam["摄像头"] --> Track["人脸追踪<br/>OpenCV"]
    Cam --> Emo["表情识别<br/>ViT / DeepFace"]
    Emo --> React["情绪反应器<br/>有损积分 + 状态机"]
    Track --> OSC["OSC over WiFi"]
    React --> OSC
    Panel["Web 控制面板"] --> OSC
    OSC --> Nodes["ESP32 花朵节点"]
```

- **[情绪反应器](python_host/vision/emotion_reactor.py)：** 表情分数持续累积和衰减，越过阈值才切换花态，避免识别噪声直接变成机械抖动。
- **[多人追踪](python_host/vision/face_tracker.py)：** 以人脸面积加权求中心，多位观众入镜时花朵不会来回跳。
- **[控制面板](python_host/ui/)：** 设备发现、按节点类型生成的 2D 控制板、情绪参数调节、动作录制与回放。
- **[节点固件](esp32_firmware/node/)：** 五类节点都通过 OSC 控制，更换主机无需重刷固件。

## 运行

**在线体验：** [互动主页和控制台](https://esp32garden.saikoro.me/)在浏览器内模拟节点，不需要硬件。本地开发见 [docs/web.md](docs/web.md)。

**本地控制面板：** 需要 Python 3.10 或以上，没有硬件也能打开。

```bash
git clone https://github.com/dattodigm/DATT3700.git
cd DATT3700
python -m pip install -r python_host/requirements.txt
python -m python_host.main --port 15000   # http://127.0.0.1:15000
```

表情识别模型的安装和 API 见 [python_host/README.md](python_host/README.md)，烧录与连接花朵见[案例文档](docs/PORTFOLIO_ZH.md#烧录与连接花朵)。

## 仓库结构

| 路径 | 内容 |
|---|---|
| [`python_host/`](python_host/) | 感知、情绪反应器、OSC 通信、Flask 控制面板、测试 |
| [`esp32_firmware/node/`](esp32_firmware/node/) | 各花朵节点的固件；队友的原始固件在 [`original/`](esp32_firmware/original/) |
| [`app/`](app/)、[`components/`](components/)、[`lib/`](lib/) | Next.js 互动主页与模拟控制台 |
| [`simulation/`](simulation/) | 离线回放装置的识别、映射和动作，以及能放进 ESP32 的小模型 |
| [`tools/`](tools/) | RGB565 转换与动画预览工具 |
| [`docs/`](docs/) | 中英文案例文档 |

## 深入了解

- [迭代经历](docs/PORTFOLIO_ZH.md#迭代经历)：从 PID 追踪、八种性格的 Digital Bloom，到最终的有损积分
- [核心实现](docs/PORTFOLIO_ZH.md#核心实现) · [技术挑战](docs/PORTFOLIO_ZH.md#技术挑战与解决) · [现场故障与恢复](docs/PORTFOLIO_ZH.md#showcase-现场可靠性插曲) · [路线图](docs/PORTFOLIO_ZH.md#后续路线图)
- 相关仓库：[EyeSeed 眼睛预览器](https://github.com/dattodigm/EyeSeed) · [GC9D01 显示驱动](https://github.com/dattodigm/Arduino_GC9D01_Driver_TFT_eSPI_Lvgl)

## 团队与致谢

Emma Su、Huanrui Cao、Kaitlyn Ly、Sawsan Al Sharafa、Xiwei Ma。个人分工见[我的职责](docs/PORTFOLIO_ZH.md#我的职责)。

表情识别参考 [EmotionDetector_deployment](https://github.com/yst002/EmotionDetector_deployment)，使用 [yst007/vit-emotion](https://huggingface.co/yst007/vit-emotion) 权重。眼睛动画改编自 [Adafruit Uncanny Eyes](https://github.com/adafruit/Uncanny_Eyes) 与 [TFT_eSPI](https://github.com/Bodmer/TFT_eSPI)。

[MIT License](LICENSE)
