# The Garden's Response

**机械花朵交互式 AI 艺术装置 · Interactive AI Flower Installation**

[完整案例（中文）](./docs/PORTFOLIO_ZH.md) · [Full case study (English)](./docs/PORTFOLIO_EN.md) · [3D 互动主页](https://esp32garden.saikoro.me/) · [EyeSeed 眼睛预览器](https://dattodigm.github.io/EyeSeed/)

![ESP32](https://img.shields.io/badge/ESP32-Embedded%20Systems-111111?style=flat-square)
![Physical Computing](https://img.shields.io/badge/Physical%20Computing-Kinetic%20Installation-2f855a?style=flat-square)
![Computer Vision](https://img.shields.io/badge/Computer%20Vision-OpenCV%20%2B%20Face%20Tracking-2563eb?style=flat-square)
![Emotion AI](https://img.shields.io/badge/Emotion%20AI-DeepFace%20%2B%20ViT-7c3aed?style=flat-square)
![Robotics](https://img.shields.io/badge/Robotics-Servo%20%2B%20DC%20Motors-d97706?style=flat-square)
![OSC](https://img.shields.io/badge/OSC-WiFi%20Control-0f766e?style=flat-square)
![UI/UX](https://img.shields.io/badge/UI%2FUX-Hardware%20Dashboard-db2777?style=flat-square)

一座会回应观众的机械花园。摄像头看到人脸和表情，Python 主机把它们转译成“花的情绪”，再通过 WiFi 驱动多个 ESP32 花朵节点：花瓣开合、花头转向、屏幕上的眼睛看向你。

> *A kinetic flower installation that watches back. A Python host reads visitors' faces and expressions, turns them into "flower emotions", and drives a network of ESP32 flowers over OSC/WiFi.*

York University **DATT 3700: Collaborative Project Development** 小组作品，入选并展出于 [YES!! Year End Showcase（InterAccess × York Digital Media, 2026）](https://dmgallery.apps01.yorku.ca/yes-year-end-showcase/)。

![The Garden's Response 展览现场](public/media/01_installation_wide.webp)

| Sue 节点：花瓣与眼睛控制 | Face Tracking 节点：四组云台舵机 |
|---|---|
| ![Sue control panel](docs/images/dashboard-sue.png) | ![Face tracking control panel](docs/images/dashboard-face-tracking.png) |

*Flask 控制面板截图，拍摄时没有连接硬件。*

**目录：** [体验与运行](#体验与运行) · [项目概述](#项目概述) · [系统架构](#系统架构) · [迭代经历](#迭代经历) · [核心实现](#核心实现) · [面板设计](#web-dashboard-设计) · [现场插曲](#showcase-现场可靠性插曲) · [技术挑战](#技术挑战与解决) · [路线图](#后续路线图) · [我的职责](#我的职责)

## 体验与运行

### 不装任何东西

- [3D 互动主页](https://esp32garden.saikoro.me/)：装置的数字孪生，以及展览照片和视频。
- [在线控制台](https://esp32garden.saikoro.me/console)：发出的指令会驱动同一座 3D 花园。节点为浏览器内模拟，不连接硬件；摄像头可选，画面只在本机分析。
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

1. 用 Arduino IDE 把 [ESP32 固件节点](#esp32-固件节点) 中的固件烧录到对应的 ESP32。Arduino IDE 要求文件夹与 `.ino` 同名，打开 Eye Anime 固件前请先把本地的 `gc9d01_eye` 文件夹改名为 `5.Animated_Eye12`。
2. 先给 `sylvie_main` 上电，它会建立 `F7OWER` 热点，其他节点会自动加入。
3. 让电脑连接 `F7OWER`，在面板中点击 **Scan Auto** 发现节点。
4. 在 **Emotion Routing Targets** 中勾选要响应情绪的花。

主机参数和 API 见 [`python_host/README.md`](python_host/README.md)。

## 项目概述

**The Garden's Response** 是 York University Digital Media Program **DATT 3700: Collaborative Project Development** 课程中的互动机械花装置。项目被选中参加 **YES!! - Year End Showcase!!**，在 InterAccess / Digital Media Year 2026 展出：[Digital Media Gallery - YES!! Year End Showcase](https://dmgallery.apps01.yorku.ca/yes-year-end-showcase/)。

这个作品将 Python 感知控制端、表情识别、OSC 网络通信与多个 ESP32 物理节点结合起来。主机通过摄像头追踪人脸并分析情绪，再把数字感知结果转译为机械花的伺服、电机、屏幕动画和预设动作，让花朵以一种具身的方式回应观众。

> Showcase 官方描述：The Garden's Response is an interactive kinetic flower installation that integrates computer vision, emotion AI, and distributed hardware nodes. The system utilizes a central Python-based host to track human faces and analyze emotional states, translating these digital perceptions into physical movements across a network of ESP32-powered flower nodes.

### 项目链接

- Showcase 页面：[YES!! Year End Showcase - The Garden's Response](https://dmgallery.apps01.yorku.ca/yes-year-end-showcase/)
- 主仓库：[dattodigm/DATT3700](https://github.com/dattodigm/DATT3700)
- 互动主页与控制台在线演示：https://esp32garden.saikoro.me/（默认使用浏览器内的模拟节点，不连接硬件）
  - 源码在仓库根目录，说明见 [docs/web.md](docs/web.md)；早期版本：[v0/kaminodice-06183338](https://github.com/dattodigm/DATT3700/tree/v0/kaminodice-06183338)
- GC9D01/TFT_eSPI 显示驱动仓库：[Arduino_GC9D01_Driver_TFT_eSPI_Lvgl](https://github.com/dattodigm/Arduino_GC9D01_Driver_TFT_eSPI_Lvgl)
- RGB565 眼睛动画预览/转换工具：[EyeSeed](https://github.com/dattodigm/EyeSeed)

## 系统架构

```text
Camera / iPhone Continuity Camera
        |
        v
Python Host (Flask + OpenCV + optional ML)
        |
        |-- FaceTracker: Haar 人脸检测，多人人脸面积加权中心
        |-- PerceptionModule: DeepFace、MediaPipe 预留、ViT 表情识别
        |-- EmotionReactor: 有损积分、状态机、OSC 路由
        |-- Web Dashboard: 实时预览、控制面板、动作录制、OSC Console
        |
        v
OSC over WiFi / USB serial fallback
        |
        v
ESP32 Flower Nodes
        |
        |-- Sylvie: AP/gateway、DC 电机、RGB LED、预设动作
        |-- Kait: DC 电机速度与运动模式
        |-- Sue: 舵机花朵开合、GC9A01 眼睛、眨眼/呼吸/追踪
        |-- Face Tracking Node: 8 舵机、4 组 pan/tilt 花朵追踪
        |-- Eye Anime Node: GC9D01/TFT_eSPI 眼睛动画与追踪
```

### Early Interaction Concept

下图是项目早期的交互概念草图，用来表达“人-感知层-机器代理-物理反馈”的循环关系。最终实现从这个概念收敛为摄像头人脸追踪、表情识别、Python Host 和 ESP32 花朵节点网络。

```mermaid
sequenceDiagram
    participant User as 🧘 User (Embodied)
    participant Sensors as 📡 Input Layer (Phone/Sensors)
    participant AI as 🧠 Machine Agent (The "Soul")
    participant Output as 🌸 Physical/Visual Body

    Note over User, Output: Theme: Interpersonal Connection in Third Spaces

    User->>Sensors: Enters Space / Touches Wall / Moves Phone
    Sensors->>AI: Transmits Raw Data (Gyro, Distance, Touch)
    
    rect rgb(240, 248, 255)
        Note right of AI: Analysis & Interpretation
        AI->>AI: Interpret "Intention" (Wekinator)<br/>(e.g., Aggressive vs. Gentle)
        AI->>AI: Determine "Emotional State"<br/>(e.g., Bloom, Withdraw, Pulse)
    end
    
    AI->>Output: Send Control Commands (OSC/Serial)
    
    par Parallel Feedback
        Output->>User: 🌺 3D Printer Component(Physical)
        Output->>User: 💡 LED Color Shift (Atmosphere)
        Output->>User: 📽️ Visual Projections (Digital)
    end

    User->>Sensors: Reacts to Feedback (Loop Continues)
```

## 迭代经历

这个项目换过几次“大脑”。下面的脉络来自各个时期的 README 和项目文档，日期均为 2026 年，链接指向当时的版本。

### 1. 让花跟着人（2 月）

最早的概念是上面那张草图：观众进入空间、触摸、移动手机，机器代理解读“意图”，再用绽放、退缩、脉动来回应。

第一版落地时先收窄为一件事：[2 月 9 日的 README](https://github.com/dattodigm/DATT3700/blob/a366065/README.md) 把它描述为用 OpenCV、PID 和 OSC 控制一朵 3D 打印花，看到人就打开，人离开就合上（[PR 1](https://github.com/dattodigm/DATT3700/pull/1)）。2 月下旬加入 8 舵机追踪底座（[`94c3111`](https://github.com/dattodigm/DATT3700/commit/94c3111)），一朵花变成了一组花。

### 2. Digital Bloom：给花八种性格（3 月初）

> 让每一朵花都有自己的情感个性！

[3 月 2 日的 README](https://github.com/dattodigm/DATT3700/blob/87e3766/README.md) 把项目重新命名为 **Digital Bloom**，设想了一个“三层仿生系统”：

- **感知与意图识别：** 用 DeepFace 读取情绪、年龄和性别，用 MediaPipe 读取姿态开放度，再由 scikit-learn 分类器归为 8 种性格，例如 JOYFUL、EMPATHY、DEFENSIVE、JEALOUS。
- **社会网络与状态机：** 某朵花被持续关注超过 5 秒，其他花就会“嫉妒”，变紫并抖动。
- **程序化物理渲染：** 用平滑插值避免突变，用 Perlin 噪声做出有机的颤动。

当时还有一个给非程序员队友用的 Tkinter 面板，可以边调花朵参数边录制训练数据。

### 3. 回到硬件：先让每朵花可靠（3 月上旬）

Digital Bloom 的控制器代码保留在 [360review](https://github.com/dattodigm/DATT3700/tree/360review) 分支。队友的原始固件多为阻塞式 `delay`，也没有统一接口。3 月 4 日移除旧的 Python 控制器（[`64d06fc`](https://github.com/dattodigm/DATT3700/commit/64d06fc)），重新定下几条原则：主机与 ESP32 彻底解耦，只用 OSC 或 HTTP 通信；先做最小可用版本；循环里不写阻塞代码。

随后抽出 WiFi、mDNS 和 OSC 模块，尝试统一的 `FlowerNode` 基类（[PR 3](https://github.com/dattodigm/DATT3700/pull/3)），并把电机升级为 PWM 调速（[PR 4](https://github.com/dattodigm/DATT3700/pull/4)）。Sylvie、Kait、Sue、人脸追踪和眼睛动画由此逐步成为同一网络里的五类节点。

### 4. 决策方式的三次转向

[3 月 30 日的协作文档](docs/deprecated/DATT3700_Collaborative_Project_ZH_EN.md)记录了行为决策怎样一步步变得可行：

1. **世界模型：** 最初想用摄像头视频和花朵控制序列来训练。受限于算力、优质数据量，以及缠线、碰撞桌面等物理约束，课程周期内难以闭环。
2. **快慢脑：** 快脑负责人脸追踪，慢脑用 VLM 对采样帧做高层决策。只有笔记本电脑时，训练与推理都不现实。
3. **有损积分：** 最终用 ViT / DeepFace 识别表情，让情绪在“池子”里累积和衰减，再映射为 `BLOOM`、`ALERT`、`SOOTHE`、`REST` 四种花态。3 月 16 日接入主机（[`d4e847d`](https://github.com/dattodigm/DATT3700/commit/d4e847d)），成为展览使用的方案。

### 5. 花睁开眼睛（3 月下旬）

显示部分经历了三次改写：GFX 全屏绘制会撕裂；改用全屏 Canvas 后内存溢出；最后只重绘眼睛所在的局部区域（[`ab9a508`](https://github.com/dattodigm/DATT3700/commit/ab9a508)、[`92c1e33`](https://github.com/dattodigm/DATT3700/commit/92c1e33)）。

为了不必每改一次就烧录一次，也为了让艺术方向的队友能自己调整，另外做了浏览器预览工具 [EyeSeed](https://github.com/dattodigm/EyeSeed)。

### 6. 为展览打磨（3 月下旬至 4 月）

- **追踪：** 舵机平滑与限位、多人面积加权中心、追踪与情绪的优先级切换（[PR 7](https://github.com/dattodigm/DATT3700/pull/7)）。
- **面板：** 从 Tkinter 换成 Flask Web 面板，加入设备发现、2D 控制板和动作录制；又用 v0 做了一版 Next.js 展示前端。
- **动作：** Kait 随机动作池（[`aa6b707`](https://github.com/dattodigm/DATT3700/commit/aa6b707)）、Sue 花瓣开合范围扩大（[`1ce843d`](https://github.com/dattodigm/DATT3700/commit/1ce843d)）、断网重连（[`3bfd502`](https://github.com/dattodigm/DATT3700/commit/3bfd502)）。

之后的展出，见 [Showcase 现场可靠性插曲](#showcase-现场可靠性插曲)。

### 想法后来去了哪里

| 早期想法 | 最终结果 |
|---|---|
| PID 控制舵机追踪 | 改为主机发布坐标，ESP32 节点负责平滑与限位 |
| 8 种性格标签 + ML 分类器 | 收敛为 4 种花态 + 有损积分 |
| 嫉妒网络 | 未进入展览版本，保留在路线图 |
| MediaPipe 姿态映射 | 保留接口，未完成动作映射 |
| Tkinter 面板录制训练数据 | Flask 面板的动作序列录制与回放 |
| 快慢脑与 VLM | 保留在路线图 |

## 核心实现

### Python 控制端与 Web Dashboard

主机端代码在 `python_host/`。基础运行方式：

```bash
python -m pip install -r python_host/requirements.txt
python -m python_host.main --port 15000
```

`python_host/ui/app.py` 中的 Flask 应用提供：

- 摄像头生命周期管理：启动、停止、切换摄像头，以及镜像预览对应的 X 方向反转。
- mDNS 设备扫描与 Gateway fallback 扫描。
- 通过 `python_host/ui/device_registry.json` 做节点类型识别与已知设备注册。
- 根据节点类型渲染不同控制面板：`sylvie`、`kait`、`sue`、`face_track`、`eye_anime`。
- Raw OSC Console、发送历史和自动刷新。
- 动作序列录制与回放，保存到 `python_host/data/sequences/<label>`。
- 人脸追踪坐标输出，可切换 OSC/WiFi 或 USB Serial。
- 调试 API：设备发现、追踪配置、表情状态、情绪反应器调参、串口命令、OSC 原始命令等。

### 人脸追踪

`python_host/vision/face_tracker.py` 使用 OpenCV Haar Cascade 作为实时追踪基础。它会检测画面中的所有人脸，选择面积最大的人脸作为 primary target，同时计算所有人脸的面积加权中心作为 tracking target。

这种加权目标对展览现场很实用：当多个观众同时进入画面时，花朵不会在不同人脸之间剧烈跳动，而是会更平滑地朝向人群的视觉重心。

`python_host/network/coordinate_publisher.py` 负责把归一化坐标以固定频率发布出去，并通过 deadband 降低无意义的小抖动。坐标可以通过 OSC `/track/norm` 发给节点，也可以通过 USB Serial 发送像素坐标用于本地调试。

### 表情识别与感知

`python_host/vision/perception.py` 把 ML 推理放在后台线程中运行，避免阻塞摄像头预览和 Web UI。

已经接入的感知路径：

- OpenCV 人脸追踪，用于低延迟目标提取。
- DeepFace 表情识别，用于常规人脸表情分析。
- ViT 表情识别，通过 `python_host/vision/vit_emotion.py` 调用 Hugging Face 模型 `yst007/vit-emotion`。

保留但未完成的方向：

- MediaPipe face mesh / pose 已经做了懒加载与接口预留，但没有完成更丰富的手势到运动参数映射。
- 眼动追踪、VLM 高层决策、视频流反馈训练等属于后续研究方向，没有在课程周期内继续投入。

### 有损积分的花朵情绪算法

核心行为逻辑在 `python_host/vision/emotion_reactor.py`。我没有把每一帧表情识别结果直接映射到电机，因为表情分类器会有噪声，物理装置也不适合像 UI 元素一样高频抖动。

Emotion Reactor 会：

- 将人类表情映射为花朵状态：`BLOOM`、`ALERT`、`SOOTHE`、`REST`；
- 根据置信度给每个状态累积分数；
- 持续对历史分数做衰减，让旧情绪逐渐消失；
- 使用进入阈值、退出阈值、最小保持时间、shock scale、burst transition 和 cooldown；
- 当状态稳定后，再根据节点类型发送对应 OSC 指令。

这个“有损积分”方法是我认为项目中最重要的创新之一。它让机械花不会因为分类器的小错误而乱动，同时又能在观众出现明显表情时产生可感知的反应。

```mermaid
---
config:
  theme: neutral
  look: neo
---
flowchart LR
    subgraph Input_Layer ["Input Layer (Noisy)"]
        Raw["Raw ViT Emotion Score<br>(High Frequency, Fluctuating)"]
    end

    subgraph Integrator ["Leaky Integrator (Temporal Integration)"]
        direction TB
        Accumulate["➕ Accumulation<br>(Score Gain over Time)"]
        Pool[/"Emotion Energy Pool<br>(Current Internal State)"/]:::poolNode
        Decay["➖ Continuous Decay / Leak<br>(Energy fades when user looks away)"]
        
        Accumulate --> Pool
        Pool --> Decay
        Decay -.-> Pool
    end

    subgraph Output_Layer ["Output"]
        Decision["Smooth Continuous Output<br>to State Machine"]
    end

    Raw --> Accumulate
    Pool ==> Decision

    classDef poolNode fill:#bbdefb,stroke:#1976d2,stroke-width:2px,color:#000
```

```mermaid
---
config:
  theme: neutral
  look: neo
---
stateDiagram-v2
    direction LR

    [*] --> REST : Initial State

    REST --> BLOOM : Score >= 1.30 (1.8 x 0.72)
    REST --> ALERT : Score >= 1.30 (1.8 x 0.72)
    REST --> SOOTHE : Score >= 1.8

    SOOTHE --> BLOOM : Score >= 1.30
    SOOTHE --> ALERT : Score >= 1.30
    BLOOM --> SOOTHE : Score < 1.0, face still visible
    ALERT --> SOOTHE : Score < 1.0, face still visible

    BLOOM --> REST : Face gone (score < 1.0, or 2.5s timeout)
    ALERT --> REST : Face gone (score < 1.0, or 2.5s timeout)
    SOOTHE --> REST : Face gone (score < 1.0, or 2.5s timeout)

    note right of BLOOM
        Hysteresis: enter high, exit low.
        A new state must also persist before switching
        (BLOOM 600ms, ALERT 375ms, SOOTHE 1725ms, REST 900ms).
        BLOOM / ALERT skip this wait when confidence >= 0.5.
    end note
```

```mermaid
---
config:
  theme: neutral
  look: neo
---
flowchart TB
    Input["Camera Frame (Human Face)"] --> ViT["ViT / DeepFace<br>(Emotion & Confidence)"]
    ViT --> Decay["Decay all scores (x 0.88)"]
    Decay --> CheckSpike{"BLOOM / ALERT emotion<br>and confidence > 0.35?"}

    CheckSpike -- "YES (Startle Reflex)" --> Shock["⚡ Shock Term<br>gain x (1 + 2.2 x (confidence - 0.35))"]
    CheckSpike -- "NO" --> Normal["Normal gain"]
    Shock --> Pool["Emotion Energy Pool"]
    Normal --> Pool

    Pool --> ThresholdCheck{"Score over enter threshold?<br>(BLOOM / ALERT 1.30, SOOTHE 1.8)"}
    ThresholdCheck -- "Passed" --> Hold["Hold time<br>(skipped for BLOOM / ALERT at confidence >= 0.5)"]
    ThresholdCheck -- "Not Passed" --> Maintain["Keep current state,<br>or relax to SOOTHE / REST"]

    Hold --> OSC["OSC Command Dispatch<br>(1.2s cooldown per node)"]
    Maintain --> OSC

    style Shock fill:#ffecb3,stroke:#ffb300,stroke-width:2px,color:#000
```

### ESP32 固件节点

生产使用的节点固件在 `esp32_firmware/node/`。

关键节点：

- `esp32_firmware/node/sylvie/sylvie_main/sylvie_main.ino`  
  Sylvie 主节点，支持 AP/gateway 行为、OSC、mDNS、客户端信息查询、双 DC 电机、RGB LED 和预设动作。

- `esp32_firmware/node/sylvie/sylvie_client/sylvie_client.ino`  
  Sylvie 从节点，用于配合集群花朵运动。

- `esp32_firmware/node/kait/kait_v2_en/kait_v2_en.ino`  
  Kait 节点固件，支持 DC 电机速度、方向、运动模式、OSC 控制和串口调试。

- `esp32_firmware/node/sue/sue_main/sue_main.ino`  
  Sue 节点固件，整合舵机花瓣开合、GC9A01 眼睛绘制、OSC 追踪、眨眼/呼吸/瞳孔行为、WiFi 重连、mDNS 和串口诊断。

- `esp32_firmware/node/face_tracking/face_tracking.ino`  
  8 舵机 pan/tilt 追踪节点，控制四朵花的朝向，包含平滑、角度限位、手动/自动模式融合、OSC 路由、mDNS metadata 和 WiFi 恢复。

- `esp32_firmware/node/gc9d01_eye/5.Animated_Eye12.ino`  
  基于 GC9D01/TFT_eSPI 的 Animated_Eye 风格固件，扩展了 OSC 追踪和动画模式。

固件的重点不是追求抽象完美，而是展览可靠性：舵机安全角度、非阻塞更新、网络重试、串口 fallback、`/info/self`、`/info/servo`、mDNS metadata 和 raw OSC 可调试性。

### 显示与 RGB565 工具链

显示模块是项目中单独的一条技术线。我移植并测试了 GC9D01/TFT_eSPI 相关行为，逆向理解了 Animated_Eye 类资源的显示逻辑，并写了转换/预览工具来降低反复烧录的时间成本。

本仓库工具：

- `tools/images_to_rgb565_header.py`：把图片序列转换为 RGB565 `PROGMEM` 头文件。
- `tools/h_to_gif_preview.py`：解析 RGB565 C 头文件，预览动画或导出 GIF。

关联公开仓库：

- [EyeSeed](https://github.com/dattodigm/EyeSeed)：方便代码能力不足的艺术方向队友可以免反复刷写固件代码就能实时预览显示效果的浏览器端 RGB565 / Uncanny Eyes 风格头文件预览器。
- [Arduino_GC9D01_Driver_TFT_eSPI_Lvgl](https://github.com/dattodigm/Arduino_GC9D01_Driver_TFT_eSPI_Lvgl)：GC9D01/TFT_eSPI 驱动移植和示例库。

## Web Dashboard 设计

当前 Flask Dashboard 的目标是现场调试和稳定演示，而不是单纯展示好看界面。

我设计了这些面板与交互：

- 实时镜像摄像头预览，并同步反转追踪发布的 X 坐标，符合观众对“镜子”的直觉。
- 模仿 iOS 摄影/对焦手感的 2D 面板
  - 用来控制 face tracking 节点的水平/垂直舵机。
  - Sylvie 双电机控制：正负速度、deadband、最小驱动力、停止按钮和 2D drive pad。
  - Sue 控制：花朵开闭程度、运动速率、眼睛开合、眼动 2D pad、眼动限位、眨眼、呼吸、瞳孔自动旋转。
  - Kait 控制：电机速度和预设动作模式。
- Emotion Reactor 的 safe / balanced / dramatic 调参预设。
- mDNS、Gateway、Manual Add 三种发现方式，以及每个节点是否接收情绪路由的勾选。
- Raw OSC Console 和历史记录，用于命令级调试。
- 动作序列录制与回放，用于采集带标签的运动数据和复现编舞。

另外，我在 [v0/kaminodice-06183338](https://github.com/dattodigm/DATT3700/tree/v0/kaminodice-06183338) 分支用 v0 做了更现代的 Next.js 前端。但因为没有和原 Flask 路由完整回归测试，合并到稳定主分支会带来额外风险，所以目前只作为展示版本保留。

后来这版前端重做成了 3D 互动主页和模拟控制台，并已合并到主分支，见 [docs/web.md](docs/web.md)。

## Showcase 现场可靠性插曲

实际 Showcase 展示过程中发生过一次很典型的现场工程问题：由于展示要求不能把藏在箱子里的电脑露出来，第二天笔记本工作站在箱子里闷太久过热关机。

系统能很快恢复，是因为架构上把“主机大脑”和“ESP32 身体节点”解耦了：

1. 备用 MacBook 连入同一个花朵 WiFi mesh/network。
2. 在备用机器上重新运行 `python_host` 和 Web Dashboard。
3. 使用 iPhone Continuity Camera 作为摄像头输入，并隐藏在花朵装饰草丛中。
4. ESP32 节点无需重刷固件，也无需重新接线，继续接收 OSC 指令。

这个小事故反而验证了项目架构的健壮性：只要网络和节点仍在，控制主机可以快速替换。

## 仓库结构

```text
DATT3700/
|-- python_host/
|   |-- main.py                         # 主机入口
|   |-- README.md                       # Host setup 与 API 说明
|   |-- ui/
|   |   |-- app.py                      # Flask Dashboard 与 API
|   |   |-- templates/index.html        # 控制面板 UI
|   |   |-- device_registry.json        # 节点类型与已知设备
|   |   `-- static/panel-fallback.css
|   |-- vision/
|   |   |-- face_tracker.py             # OpenCV 人脸追踪
|   |   |-- perception.py               # DeepFace / ViT / MediaPipe hooks
|   |   |-- vit_emotion.py              # Hugging Face ViT detector
|   |   `-- emotion_reactor.py          # 有损情绪池化与路由
|   |-- network/
|   |   |-- osc_sender.py               # OSC target 管理与历史
|   |   |-- node_discovery.py           # mDNS 与 gateway discovery
|   |   |-- coordinate_publisher.py     # 追踪坐标发布
|   |   `-- serial_sender.py            # USB serial 调试路径
|   `-- tests/
|
|-- esp32_firmware/
|   |-- node/
|   |   |-- sylvie/
|   |   |-- kait/
|   |   |-- sue/
|   |   |-- face_tracking/
|   |   `-- gc9d01_eye/
|   |-- original/                       # 队友提供的原始 sketch
|   `-- refactor_example/               # 早期抽象实验
|
|-- simulation/                         # 离线回放：识别、映射、动作，和能放进 ESP32 的小模型
|
|-- tools/
|   |-- images_to_rgb565_header.py
|   `-- h_to_gif_preview.py
|
`-- docs/
    |-- PORTFOLIO_EN.md
    |-- PORTFOLIO_ZH.md
    `-- deprecated/                     # 旧课程交付文档
```

## 技术挑战与解决

| 挑战 | 解决方式 |
|---|---|
| 表情识别结果有噪声，直接驱动电机会抖动。 | 设计有损积分情绪反应器，加入衰减、阈值、保持时间、shock scale 和 cooldown。 |
| 多人进入画面时，追踪目标容易跳。 | 使用面积加权中心，同时保留 primary face overlay 便于调试。 |
| ESP32 节点硬件能力不同、OSC 命令不同。 | 用 device registry、按节点类型渲染 UI、按节点类型路由 OSC。 |
| 展览布置时调试 WiFi 设备成本高。 | 加入 mDNS、Gateway fallback、Raw OSC history、`/info/self`、`/info/servo` 和串口 fallback。 |
| Sue 节点屏幕全屏绘制撕裂。 | 改为 Canvas 缓冲，再因全屏 Canvas 内存溢出改为局部精灵图重绘。 |
| 隐藏主机在 Showcase 期间过热关机。 | 备用 MacBook 快速接入同一网络，复用 Python host、Dashboard 和 iPhone 相机继续展示。 |

## 当前状态

已经稳定用于 Final Presentation 和公开 Showcase 的部分：

- 人脸追踪、Web Dashboard、OSC 路由、串口调试可用。
- DeepFace 与 ViT 表情识别已接入。
- 花朵情绪池化与运动路由已实现。
- Sylvie、Kait、Sue、face tracking、eye animation 节点均有可用固件。
- Dashboard 中的动作序列录制与回放已实现。
- RGB565 / GC9D01 显示工具链可用。

有意冻结或未合并的部分：

- Next.js 前端已并入主分支，作为互动主页和模拟控制台；可选择连接 Flask 后端，但尚未配合真实硬件完整测试。
- MediaPipe 手势到运动参数映射仍是后续方向。
- 固件抽象曾经做过实验，但没有在所有节点上完全统一。

## 后续路线图

如果这个项目从课程作品继续发展成长期平台，我会优先考虑：

- 双/多摄像头控制。
- 群体嫉妒算法或多花朵社会性行为。
- 采集更多情绪与预设动作序列，用于 ML 训练。
- 固件抽象与跨节点统一模块。
- 更精简稳定的热点 / Mesh 网络模块，或使用 ESP-NOW / 更低延迟协议替代当前 OSC 路径。
- MediaPipe 姿态与手势识别，把人的身体动作映射到花朵运动参数。
- 眼动追踪和注视时长驱动行为。
- 快慢脑双脑架构：实时追踪作为快脑，高层推理作为慢脑。
- VLM 集成：图片序列化、拼图摘要、高层决策。
- 视频流反馈、自主调试和离线训练闭环。
- 将现代 Next.js Dashboard 与 Python Host API 完整联调。


```mermaid
---
config:
  theme: redux
  look: neo
  layout: dagre
---
flowchart TB
    subgraph Slow_Brain ["Slow Brain (Cerebrum)"]
        direction TB
        Node_RTX["Host: RTX 4060 Laptop (Semantic & Cognitive)"]:::labelNode
        Cam_USB["USB Webcam (Global FOV)"]
        VLM["VLM Inference Engine<br>(LLaVA / Qwen-VL):<br>Complex Emotion Decision / Asynchronous Frame Sampling"]
        Emotion_Dict[/"Semantic Payload <br>(Expandable 12+):<br>Curious, Shy, Agitated, Bored, ..."/]:::payloadNode
        
        Node_RTX ~~~ Cam_USB
        VLM -. "Outputs Tags" .-> Emotion_Dict
    end

    subgraph Fast_Brain ["Fast Brain (Cerebellum)"]
        direction TB
        Node_Mac["Host: MacBook <br> (Real-time Hub & Control)"]:::labelNode
        Cam_iPhone["iPhone Continuity Camera (High-Res Center FOV)"]
        
        subgraph CV_Pipeline ["Perception Pipeline <br>(30-60Hz)"]
            CV_Module["OpenCV / ViT: <br>Face Tracking & Expression & Jealousy Swarm Algorithm"]
        end
        
        subgraph UI_Pipeline ["Dashboard & Recording"]
            WebUI["Flask WebUI Control Panel: <br>Behavior Sequence Editor & Data Tag Labeling"]
        end
        
        Arbiter{"OSC Server & Central Arbiter <br>(State Machine / 1-Way Interrupt / Action Queue)"}
        
        Node_Mac ~~~ Cam_iPhone
    end

    subgraph Comm_Layer ["Communication Layer"]
        ESP32_Mesh["Local Area Network<br>(UDP OSC / JSON over HTTP)"]
    end

    subgraph Physical_Actuators ["Physical Actuator Nodes"]
        direction LR
        Node_Tracking["Face Tracking Node:<br>1× ESP32 | 8× Servos <br>(4 Pairs X/Y)"]
        Node_Sylvie["Sylvie Cluster:<br>2× ESP32 | 4× DC Motors<br>(8 Flowers)"]
        Node_Sue["Sue Node:<br>1× ESP32 | 1× Servo <br>(Open/Close)"]
        Node_Kait["Kait Node:<br>1× ESP32 | 1× DC Motor <br>(Rotation)"]
    end
    Cam_USB --> VLM
    Cam_iPhone --> CV_Module
    CV_Module -- "Continuous Coordinates <br>& Weights" --> Arbiter
    UI_Pipeline -- "Pre-recorded Sequence Mapping" --> Emotion_Dict
    Emotion_Dict -- "Asynchronous OSC <br>(Override / Emotion Tags)" --> Arbiter
    Arbiter -- "Smoothed Tracking / Sequence Playback" --> ESP32_Mesh
    

    
    ESP32_Mesh --> Node_Tracking
    ESP32_Mesh --> Node_Sylvie
    ESP32_Mesh --> Node_Sue
    ESP32_Mesh --> Node_Kait
    classDef brain fill:#1e1e1e,stroke:#333,stroke-width:2px,color:#fff
    classDef node fill:#2d3748,stroke:#4a5568,stroke-width:1px,color:#fff
    classDef comm fill:#004225,stroke:#00ff00,stroke-width:1px,color:#fff
    classDef labelNode fill:none,stroke:none,color:#333,font-style:italic,font-weight:bold
    classDef payloadNode fill:#ffed4a,stroke:#f6993f,stroke-width:1px,color:#333,stroke-dasharray: 5 5
    
    ESP32_Mesh:::comm
    Node_Tracking:::node
    Node_Sylvie:::node
    Node_Sue:::node
    Node_Kait:::node
    
    style Fast_Brain fill:#FFCDD2,color:#333
    style Slow_Brain fill:#FFF9C4,color:#333
    style Comm_Layer fill:#E1BEE7,color:#333
    style Physical_Actuators fill:#C8E6C9,color:#333
    style CV_Pipeline fill:none,stroke:#666,stroke-dasharray: 5 5
    style UI_Pipeline fill:none,stroke:#666,stroke-dasharray: 5 5
```



## Credits
- ViT 参考实现：[yst002/EmotionDetector_deployment](https://github.com/yst002/EmotionDetector_deployment)
- ViT 权重：[yst007/vit-emotion](https://huggingface.co/yst007/vit-emotion/tree/main)
- 眼睛动画和 TFT 显示部分基于 Adafruit Uncanny Eyes 与 TFT_eSPI 生态进行学习、适配和二次开发。



## 我的职责

这是一个小组装置项目，但最终的软件集成、控制架构、调试面板和大部分工程化工作主要由我完成。

以下文件/目录是队友提供的原始固件，我在仓库中保留作为来源参考：

- `esp32_firmware/original/esp32_sylvie/sylvie_origin.c`
- `esp32_firmware/original/esp32_kait/esp32_kait.ino`
- `esp32_firmware/original/Face_tracking`
- `esp32_firmware/original/esp32_sue`

我的主要贡献包括：

- Python 控制端、Flask Web Dashboard、OSC 路由、串口调试、设备发现和动作序列录制。
- OpenCV 人脸追踪与多人人脸的面积加权目标池化。
- DeepFace 表情分析接入。
- ViT 表情分析接入：参考外部实现，并使用托管在 Hugging Face 的 `yst007/vit-emotion` 权重。
- “有损积分”花朵情绪算法：对人类表情做积累、衰减、阈值判断、状态切换和节点路由。
- ESP32 固件整合：WiFi AP/STA、mDNS、OSC 命令、串口回退调试、物理安全限位、节点发现与信息查询。
- Web 调试面板的 UI/UX：按节点类型渲染不同控制器，包括人脸追踪舵机、Sylvie 双电机、Sue 花朵开合/眼睛控制、Kait 动作模式、Raw OSC Console、动作录制与回放。
- GC9D01 显示驱动移植、Uncanny Eyes / Animated_Eye 示例逆向、RGB565 二进制转换工具，以及与人脸追踪眼动的整合。
- Sue 节点屏幕撕裂与内存问题修复：从全屏绘制改为 Canvas，再在全屏 Canvas 内存溢出后改为精灵图局部重绘，最终解决画面撕裂和内存限制问题。局部画布为 136×144，约为 240×240 全屏缓冲的三分之一。

[MIT License](LICENSE)

---

<div align="center">

**Made with ❤️ for DATT3700**  
*Bringing digital eyes to botanical follower installations 🎨👁️🌸*

Team project by Emma Su, Huanrui Cao, Kaitlyn Ly, Sawsan Al Sharafa, and Xiwei Ma.

</div>
