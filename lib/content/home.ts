import type { HumanEmotion } from "../garden/reactor";

export type Lang = "zh" | "en";
type T = Record<Lang, string>;

const GH = "https://github.com/dattodigm/DATT3700";
export const LINKS = {
  repo: GH,
  showcase: "https://dmgallery.apps01.yorku.ca/yes-year-end-showcase/",
  eyeseed: "https://dattodigm.github.io/EyeSeed/",
};

export const ui = {
  lead: { zh: "一座会看人脸色的机械花园", en: "A mechanical garden that reads your face" },
  intro: {
    zh: "移动鼠标或用手指划过屏幕，花会转头看你。在下方选一个表情，或者打开摄像头对它们笑一笑。",
    en: "Move your pointer or finger and the flowers turn to look. Pick an expression below, or switch on your camera and smile at them.",
  },
  meta: {
    zh: "互动装置，2026。约克大学 DATT 3700 课程作品，入选 YES!! Year End Showcase。",
    en: "Interactive installation, 2026. Made in DATT 3700 at York University and selected for the YES!! Year End Showcase.",
  },
  kicker: { zh: "互动动力装置 · 2026", en: "Interactive kinetic installation · 2026" },
  explore: { zh: "自由查看装置", en: "Look around" },
  apart: { zh: "拆开", en: "Take apart" },
  together: { zh: "装回", en: "Reassemble" },
  specimen: { zh: "标本", en: "Specimen" },
  anatomy: { zh: "解剖", en: "Anatomy" },
  anatomyNote: { zh: "模型是示意，造型做了夸张；零件和数字来自装置本身。", en: "The model is a stylised drawing. The parts and the numbers are the installation's own." },
  live: { zh: "实时", en: "Live" },
  scroll: { zh: "向下滚动", en: "Scroll" },
  exitExplore: { zh: "返回介绍", en: "Back to the story" },
  console: { zh: "打开控制台", en: "Open the console" },
  film: { zh: "播放现场影片", en: "Play the film" },
  soundOn: { zh: "打开声音", en: "Turn sound on" },
  soundOff: { zh: "静音", en: "Mute" },
  close: { zh: "关闭", en: "Close" },
  loading: { zh: "花园正在搭建", en: "Setting up the garden" },
  noWebgl: {
    zh: "这台设备无法显示 3D 场景，下面的介绍和影像仍可浏览。",
    en: "This device can't show the 3D scene. The story and footage below still work.",
  },
  dockLabel: { zh: "你的表情", en: "Your expression" },
  leave: { zh: "走开", en: "Walk away" },
  camOn: { zh: "用摄像头", en: "Use camera" },
  camOff: { zh: "关摄像头", en: "Stop camera" },
  camLoading: { zh: "正在启动", en: "Starting" },
  camDenied: { zh: "没有拿到摄像头权限，可以在浏览器地址栏里重新允许。", en: "Camera access was blocked. You can allow it from the address bar." },
  camFailed: { zh: "人脸识别没有加载成功，请再试一次。", en: "Face detection didn't load. Please try again." },
  camPrivacy: { zh: "画面只在你的浏览器里分析，不会上传。", en: "Video is analysed in your browser and never uploaded." },
} satisfies Record<string, T>;

/** Counted from python_host/ui/device_registry.json and the firmware folders. */
export const facts: { n: string; label: T }[] = [
  { n: "03", label: { zh: "种机械花", en: "mechanical species" } },
  { n: "05", label: { zh: "个 ESP32 节点", en: "ESP32 nodes" } },
  { n: "09", label: { zh: "个舵机", en: "servos" } },
  { n: "04", label: { zh: "种情绪", en: "moods" } },
];

export const emotions: { id: HumanEmotion; label: T }[] = [
  { id: "happy", label: { zh: "微笑", en: "Smile" } },
  { id: "surprise", label: { zh: "惊讶", en: "Gasp" } },
  { id: "angry", label: { zh: "皱眉", en: "Frown" } },
  { id: "sad", label: { zh: "难过", en: "Look sad" } },
];

export const states = {
  BLOOM: { zh: "绽放", en: "Bloom" },
  ALERT: { zh: "警觉", en: "Alert" },
  SOOTHE: { zh: "安抚", en: "Soothe" },
  REST: { zh: "休息", en: "Rest" },
} satisfies Record<string, T>;

export const specimens = [
  {
    id: "sentivora" as const,
    name: "Sentivora Bloom",
    label: {
      zh: "成簇生长的花，会追踪附近的动静。有些花心像眼睛，盯着闯入者。它们像同一个生命那样反应：好奇、谨慎，清醒得让人发毛。周围没人的时候，它们喜欢休息。",
      en: "A cluster-growing flower that tracks nearby movement. Some bear eye-like centers that watch intruders and they react as one curious, cautious, and eerily aware. When there is no one around they often enjoy resting.",
    },
    quote: true,
    build: {
      zh: "四朵树脂花各装一对水平与俯仰舵机，由一块 ESP32 控制。红花和粉花中央是圆形屏幕。没有人时，屏幕播放 25 帧的眼睛动画；有人靠近，它改为注视。",
      en: "Each of the four resin flowers rides on a pan and tilt servo pair, all driven by one ESP32. The red and pink ones have a round display at the centre. With nobody around it plays a 25-frame eye animation; when someone comes close it looks at them.",
    },
    readout: "servo" as const,
    node: "face_track_1 + eye_anime_1",
    parts: [
      { name: { zh: "圆形屏幕", en: "Round display" }, note: { zh: "没人时播放眼睛动画，有人靠近改为注视。只重画眼睛所在的一小块。", en: "Plays the eye animation when alone and looks at whoever comes close. Only the patch around the eye is redrawn." } },
      { name: { zh: "树脂花瓣", en: "Resin petals" }, note: { zh: "围着屏幕的一圈花瓣，跟着花头一起转。", en: "A ring of petals around the display that turns with the head." } },
      { name: { zh: "俯仰舵机", en: "Tilt servo" }, note: { zh: "让花抬头或低头。", en: "Lifts and lowers the head." } },
      { name: { zh: "水平舵机", en: "Pan servo" }, note: { zh: "让花左右转。四朵花共八个舵机。", en: "Turns the head left and right. Four flowers, eight servos." } },
      { name: { zh: "ESP32", en: "ESP32" }, note: { zh: "一块板驱动全部八个舵机，负责平滑和限位。", en: "One board drives all eight servos and handles smoothing and limits." } },
    ],
  },
  {
    id: "luminroot" as const,
    name: "Luminroot Veil",
    label: {
      zh: "一朵硕大的浅色花，花尖泛蓝，在黑暗里微微发光。静止时它是盛开的，受到威胁就把自己封闭起来，归于沉寂。",
      en: "A large, pale flower tipped in blue that glows softly in darkness. When at rest it shows a bloomed state but when threatened, it seals itself shut, vanishing into stillness.",
    },
    quote: true,
    build: {
      zh: "一个舵机带动全部花瓣。花瓣每次只走一度，步速随情绪变化：警觉时 8 毫秒一步，休息时 28 毫秒一步。对它皱眉试试。",
      en: "A single servo moves every petal, one degree at a time. The pace depends on mood: 8 ms per step when alert, 28 ms at rest. Try frowning at it.",
    },
    readout: "petal" as const,
    node: "sue_1",
    parts: [
      { name: { zh: "花瓣", en: "Petals" }, note: { zh: "浅色，花尖泛蓝。静止时张开，警觉时合上。", en: "Pale, tipped in blue. Open at rest, shut when alert." } },
      { name: { zh: "连杆", en: "Linkage" }, note: { zh: "把一个舵机的转动分给每一片花瓣。", en: "Shares one servo's turn between every petal." } },
      { name: { zh: "舵机", en: "Servo" }, note: { zh: "每次只走一度，8 到 28 毫秒一步。", en: "Moves one degree at a time, 8 to 28 ms a step." } },
      { name: { zh: "ESP32", en: "ESP32" }, note: { zh: "收到 /state 指令后换一种步速。", en: "Changes pace when a /state command arrives." } },
    ],
  },
  {
    id: "velcryn" as const,
    name: "Velcryn Lure",
    label: {
      zh: "一圈红色触须围着纠缠的花心，整株绕轴转动。",
      en: "Red tendrils ring a tangled core, and the whole plant turns on its axis.",
    },
    quote: false,
    build: {
      zh: "一个直流电机，六种动作：轻摆、快转、颤动、加速、缓停、脉冲启动。每种情绪从自己的动作池里随机抽一个，所以同样的表情不会总换来同样的回应。",
      en: "One DC motor with six motions: sway, spin, tremble, accelerate, brake and pulse. Each mood draws at random from its own pool, so the same expression doesn't always earn the same reply.",
    },
    readout: "motor" as const,
    node: "F7OWER_kait",
    parts: [
      { name: { zh: "红色触须", en: "Red tendrils" }, note: { zh: "一圈向内勾的触须，转得快时被甩开。", en: "A ring of hooked tendrils that fling outwards at speed." } },
      { name: { zh: "花心", en: "Core" }, note: { zh: "纠缠在一起的卷须。", en: "A tangle of curled strands." } },
      { name: { zh: "直流电机", en: "DC motor" }, note: { zh: "六种动作：轻摆、快转、颤动、加速、缓停、脉冲启动。", en: "Six motions: sway, spin, tremble, accelerate, brake and pulse." } },
      { name: { zh: "ESP32", en: "ESP32" }, note: { zh: "收 /motion 和 /motor 指令，非阻塞地驱动电机。", en: "Takes /motion and /motor commands and drives the motor without blocking." } },
    ],
  },
];

export const system = {
  title: { zh: "它怎么读懂你的脸", en: "How it reads your face" },
  body: {
    zh: "电脑藏在展台里，花丛边的手机当摄像头。表情识别每一帧都在跳，直接拿去驱动电机，花会抽搐。所以我给它加了一个会漏水的情绪池：表情不断往里注水，池子同时在漏。水位越过虚线，花才换一种状态；你移开视线，情绪就慢慢流走。",
    en: "The computer is hidden inside a plinth and a phone beside the moss acts as its camera. Expression scores jump around on every frame, and wiring them straight to motors makes the flowers twitch. So I gave them a leaky pool of emotion: your expression fills it while it steadily drains. Only when the level passes the dashed line does the garden change state, and when you look away the feeling ebbs.",
  },
  note: {
    zh: "这里运行的是装置代码的浏览器移植版，阈值、增益和衰减都与原版相同。你的输入来自鼠标、按钮或摄像头，没有连接真实硬件。",
    en: "This is a browser port of the installation's code with the same thresholds, gains and decay. Input comes from your pointer, the buttons or your camera. No hardware is connected.",
  },
  level: { zh: "情绪池", en: "Emotion pool" },
  osc: { zh: "发给花的指令", en: "Commands to the flowers" },
  sees: { zh: "它看到", en: "It sees" },
  nobody: { zh: "没有人", en: "nobody" },
};

export const emotionNames: Record<HumanEmotion, T> = {
  happy: { zh: "开心", en: "happy" },
  surprise: { zh: "惊讶", en: "surprise" },
  angry: { zh: "生气", en: "angry" },
  fear: { zh: "害怕", en: "fear" },
  disgust: { zh: "厌恶", en: "disgust" },
  sad: { zh: "难过", en: "sad" },
  neutral: { zh: "平静", en: "neutral" },
};

export const visitors = {
  title: { zh: "展览现场", en: "At the showcase" },
  body: {
    zh: "真正的考验是陌生人。有人捂嘴惊呼，有人凑过去闻一朵 3D 打印的花，有人反复挥手，想弄清它到底在看谁。",
    en: "Strangers were the real test. Someone gasped into their hand, someone leaned in to smell a 3D-printed flower, someone kept waving to work out who it was looking at.",
  },
};

export const clips: { id: string; label: T; wide?: boolean }[] = [
  { id: "hands", label: { zh: "双手引着花转头", en: "Leading the flowers with both hands" }, wide: true },
  { id: "react", label: { zh: "花突然看过来", en: "The moment it looks back" } },
  { id: "smell", label: { zh: "凑近闻一闻", en: "Leaning in to smell it" } },
  { id: "wave", label: { zh: "挥手试探", en: "A testing wave" } },
  { id: "point", label: { zh: "指给朋友看", en: "Pointing it out" } },
  { id: "reach", label: { zh: "伸手去碰", en: "Reaching in" } },
  { id: "camera", label: { zh: "拍下它在看你", en: "Filming it watching you" }, wide: true },
  { id: "watch", label: { zh: "一起等它回应", en: "Waiting for a reply together" } },
  { id: "lean", label: { zh: "俯身端详红花", en: "A closer look at the red one" } },
];

export interface Stage {
  stage: number;
  when: T;
  title: T;
  text: T;
  /** Ideas that were tried and dropped, in order. The last one stayed. */
  tries?: { name: T; text: T }[];
  links?: [string, string][];
  image?: { src: string; alt: T };
}

/** Based on the project README and its earlier versions (Feb 9, Mar 2, Apr 26), plus the bilingual project document. */
export const timeline: Stage[] = [
  {
    stage: 0,
    when: { zh: "最初的草图", en: "First sketch" },
    title: { zh: "先画出一个循环", en: "Start with a loop" },
    text: {
      zh: "人走进空间，机器揣摩意图，再用身体回应，人又对回应作出反应。最早设想用手机陀螺仪、距离和触摸来感知，用 Wekinator 判断来者是温柔还是粗暴。后来输入收敛成一只摄像头，循环留了下来。",
      en: "A person enters, the machine guesses their intention and answers with its body, and the person reacts in turn. The sketch sensed phones, distance and touch, with Wekinator judging gentle from aggressive. The inputs shrank to one camera. The loop stayed.",
    },
  },
  {
    stage: 1,
    when: { zh: "2 月 9 日", en: "February 9" },
    title: { zh: "一朵会追人的花", en: "A flower that follows you" },
    text: {
      zh: "第一版 README 只写了一件事：看见人，花就打开并跟着转；人走了，花就合上。OpenCV 找脸，PID 控制两个舵机，指令走 OSC。两周后，它变成 8 个舵机带动的四朵花。",
      en: "The first README promised one thing: see a person, open and follow; lose them, close. OpenCV found the face, PID drove two servos, and commands went over OSC. Two weeks later it was four flowers on eight servos.",
    },
    links: [["README v1", `${GH}/blob/a366065/README.md`], ["94c3111", `${GH}/commit/94c3111`]],
  },
  {
    stage: 2,
    when: { zh: "3 月 2 日", en: "March 2" },
    title: { zh: "Digital Bloom：八种性格", en: "Digital Bloom: eight personalities" },
    text: {
      zh: "野心最大的一版。花要读懂年龄、情绪和姿态，拥有从 JOYFUL 到 PREDATORY 的八种性格。一朵花被看太久，别的花还会嫉妒。“花也有情绪”从这里开始。",
      en: "The most ambitious draft. Flowers would read age, mood and posture and wear one of eight personalities, from JOYFUL to PREDATORY. Watch one too long and the others got jealous. This is where flowers got feelings.",
    },
    links: [["Digital Bloom README", `${GH}/blob/87e3766/README.md`]],
  },
  {
    stage: 3,
    when: { zh: "3 月 4 日", en: "March 4" },
    title: { zh: "推倒重来，先把地基打牢", en: "Tear it down, fix the foundation" },
    text: {
      zh: "旧控制器移除，固件退回最简版本。原来的代码靠 delay 等待，电机一转就听不见新指令。重写成非阻塞循环，网络拆成独立模块，几块 ESP32 才真正连成一座花园。",
      en: "The old controller was removed and the firmware went back to basics. It had relied on delay, so a turning motor was deaf to new commands. Non-blocking loops and a separate network module finally joined the ESP32s into one garden.",
    },
    links: [["1c24efe", `${GH}/commit/1c24efe`], ["PR 3", `${GH}/pull/3`]],
  },
  {
    stage: 4,
    when: { zh: "3 月中旬", en: "Mid March" },
    title: { zh: "大脑换了三代", en: "Three brains" },
    text: { zh: "怎么从一张脸走到一朵花的动作，前后试了三条路。", en: "Getting from a face to a flower's movement took three attempts." },
    tries: [
      {
        name: { zh: "世界模型", en: "World model" },
        text: { zh: "用视频和控制记录训练。算力和干净数据都不够，线会缠住，花会撞上桌面。", en: "Train on video and motor logs. There was too little compute and clean data, cables tangled and flowers hit the table." },
      },
      {
        name: { zh: "快慢脑", en: "Fast and slow brain" },
        text: { zh: "人脸追踪管反射，视觉语言模型管决策。一台笔记本跑不动。", en: "Face tracking for reflexes, a vision-language model for decisions. One laptop couldn't run it." },
      },
      {
        name: { zh: "情绪池", en: "Emotion pool" },
        text: { zh: "ViT 和 DeepFace 只提供表情线索，积累与衰减决定花的状态。八种性格收成四种情绪，它跑进了展厅。", en: "ViT and DeepFace only supply cues; accumulation and decay decide the state. Eight personalities became four moods, and this one made the show." },
      },
    ],
    links: [["d4e847d", `${GH}/commit/d4e847d`]],
  },
  {
    stage: 5,
    when: { zh: "3 月 23 日", en: "March 23" },
    title: { zh: "人一多，花就甩头", en: "Crowds made it whip around" },
    text: {
      zh: "只追一张脸时没问题，几个人同时入镜，目标就跳来跳去。改成按面积加权取所有人脸的中心，花会平稳地转向人群。控制台里也有了像手机对焦一样的二维触控板，不写代码的队友也能调动作。",
      en: "One face was fine. With several, the target jumped between them. Tracking the area-weighted centre of every face let the flowers turn smoothly to the crowd. The console also gained a touch pad modelled on phone-camera focus, so teammates who don't code could tune motion.",
    },
    links: [["PR 7", `${GH}/pull/7`]],
  },
  {
    stage: 6,
    when: { zh: "3 月 25 日", en: "March 25" },
    title: { zh: "花睁开眼睛", en: "It opens its eyes" },
    text: {
      zh: "全屏绘制会撕裂，换成整屏画布又撑爆内存，最后只重画眼睛所在的那一小块。每改一次图案都要重新烧录，太折磨人，于是我做了 EyeSeed，让美术队友在浏览器里直接预览。",
      en: "Drawing full screen tore, and a full-screen canvas ran out of memory, so only the small area around the eye is redrawn. Reflashing for every artwork change was miserable, so I built EyeSeed to let the art team preview eyes in a browser.",
    },
    links: [["ab9a508", `${GH}/commit/ab9a508`], ["EyeSeed", LINKS.eyeseed]],
    image: { src: "/media/08_eye_flower_red.webp", alt: { zh: "红色树脂花，花心的圆屏上是一只眼睛", en: "Red resin flower with an eye on its round display" } },
  },
  {
    stage: 7,
    when: { zh: "4 月", en: "April" },
    title: { zh: "长成一座花园", en: "It becomes a garden" },
    text: {
      zh: "树脂花瓣、苔藓、展台和线路终于装到一起，在期末展示上完整亮相。花瓣开合范围放宽了一倍，节点断网后会自己重连。",
      en: "Resin petals, moss, plinths and wiring finally came together for the final presentation. Petal travel doubled, and nodes learned to reconnect on their own.",
    },
    links: [["1ce843d", `${GH}/commit/1ce843d`], ["3bfd502", `${GH}/commit/3bfd502`]],
    image: { src: "/media/09_two_eyes.webp", alt: { zh: "期末展示版本：黄墙前的两朵眼睛花", en: "Final presentation version: two eyed flowers against a yellow wall" } },
  },
  {
    stage: 8,
    when: { zh: "Year End Showcase", en: "Year End Showcase" },
    title: { zh: "第二天，主机过热关机", en: "Day two: the host overheats" },
    text: {
      zh: "展示要求不能露出电脑，它在箱子里闷到过热关机。换上备用 MacBook 连进花的网络，用藏在草丛里的 iPhone 当摄像头，展览就继续了。节点不用重刷，也不用重新接线，因为大脑和身体本来就是分开的。",
      en: "The computer had to stay out of sight, and inside its box it overheated and shut down. A spare MacBook joined the flowers' network with an iPhone hidden in the greenery as its camera, and the show went on. Nothing was reflashed or rewired, because brain and body were already separate.",
    },
    image: { src: "/media/20_watching_together.webp", alt: { zh: "观众围在装置前", en: "Visitors gathered at the installation" } },
  },
];

export const timelineIntro = {
  title: { zh: "它是怎么长成的", en: "How it grew" },
  body: { zh: "往下滚动，旁边散开的零件会一步步装回去。画面是示意，内容整理自我各个时期写的 README。", en: "Scroll and the loose parts beside you come together step by step. The picture is illustrative; the story comes from the READMEs I wrote along the way." },
};

export const credits = {
  title: { zh: "五个人，一座花园", en: "Five people, one garden" },
  team: "Emma Su, Huanrui Cao, Kaitlyn Ly, Sawsan Al Sharafa, Xiwei Ma",
  role: {
    zh: "我负责感知与控制软件、情绪算法、控制面板、ESP32 固件整合，以及眼睛屏幕的驱动和工具。队友提供的原始固件保留在仓库的 original 目录。",
    en: "I built the perception and control software, the emotion algorithm, the control panel, the ESP32 firmware integration, and the display drivers and tools for the eyes. Teammates' original sketches are kept in the repository's original folder.",
  },
  consoleTitle: { zh: "亲手操作这座花园", en: "Take the controls" },
  consoleBody: { zh: "布展时用的控制台也搬到了网页上。拖动舵机、切换动作、录一段编舞，3D 花会照做。", en: "The control panel from the build now runs on the web. Move servos, trigger motions or record a sequence, and the 3D flowers follow." },
  thanks: {
    zh: "眼睛动画基于 Adafruit Uncanny Eyes 与 TFT_eSPI 二次开发。表情识别使用 yst007/vit-emotion 权重。",
    en: "Eye animation builds on Adafruit Uncanny Eyes and TFT_eSPI. Expression recognition uses the yst007/vit-emotion weights.",
  },
  repo: { zh: "源码", en: "Source code" },
  showcase: { zh: "展览页面", en: "Showcase page" },
};
