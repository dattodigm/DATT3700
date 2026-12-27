import type { HumanEmotion } from "../garden/reactor";

export type Lang = "zh" | "en";
type T = Record<Lang, string>;

const GH = "https://github.com/dattodigm/DATT3700";
export const LINKS = {
  repo: GH,
  showcase: "https://dmgallery.apps01.yorku.ca/yes-year-end-showcase/",
  eyeseed: "https://dattodigm.github.io/EyeSeed/",
  eyeseedRepo: "https://github.com/dattodigm/EyeSeed",
  gc9d01: "https://github.com/dattodigm/Arduino_GC9D01_Driver_TFT_eSPI_Lvgl",
};

export const ui = {
  lead: { zh: "一座会看人脸色的机械花园", en: "A mechanical garden that reads your face" },
  intro: {
    zh: "移动鼠标或用手指划过屏幕，花会转头看你。在下方选一个表情，或者打开摄像头对它们笑一笑。",
    en: "Move your pointer or finger and the flowers turn to look. Pick an expression below, or switch on your camera and smile at them.",
  },
  kicker: { zh: "互动动力装置 · 2026 · 约克大学 DATT 3700", en: "Interactive kinetic installation · 2026 · York University DATT 3700" },
  explore: { zh: "自由查看装置", en: "Look around" },
  apart: { zh: "拆开", en: "Take apart" },
  together: { zh: "装回", en: "Reassemble" },
  specimen: { zh: "标本", en: "Specimen" },
  anatomy: { zh: "解剖", en: "Anatomy" },
  anatomyNote: {
    zh: "模型是示意，造型做了夸张；零件和数字来自装置本身。展览时电路板和线路都藏在木箱底座里，这里把底座切开来画。",
    en: "The model is a stylised drawing. The parts and the numbers are the installation's own. At the show the boards and wiring were hidden in the wooden box base, which is drawn cut open here.",
  },
  cue: { zh: "向下滚动", en: "Scroll down" },
  cueNote: { zh: "下一站是展览现场：看陌生人怎么和花打交道", en: "Next, the show: strangers meeting the flowers" },
  chapters: { zh: "章节", en: "Chapters" },
  exitExplore: { zh: "返回介绍", en: "Back to the story" },
  console: { zh: "打开控制台", en: "Open the console" },
  film: { zh: "播放现场影片", en: "Play the film" },
  toShow: { zh: "现场实拍 · 去看展览现场", en: "Filmed at the show · see it" },
  soundOn: { zh: "打开声音", en: "Turn sound on" },
  soundOff: { zh: "静音", en: "Mute" },
  close: { zh: "关闭", en: "Close" },
  loading: { zh: "花园正在搭建", en: "Setting up the garden" },
  noWebgl: {
    zh: "这台设备无法显示 3D 场景，下面的介绍和影像仍可浏览。",
    en: "This device can't show the 3D scene. The story and footage below still work.",
  },
  dockLabel: { zh: "你的表情", en: "Your expression" },
  leave: { zh: "走开", en: "Leave" },
  camOn: { zh: "摄像头", en: "Camera" },
  camOff: { zh: "关摄像头", en: "Stop" },
  camLoading: { zh: "启动中", en: "Starting" },
  camDenied: { zh: "没有拿到摄像头权限，可以在浏览器地址栏里重新允许。", en: "Camera access was blocked. You can allow it from the address bar." },
  camFailed: { zh: "人脸识别没有加载成功，请再试一次。", en: "Face detection didn't load. Please try again." },
  camPrivacy: { zh: "画面只在你的浏览器里分析，不会上传。", en: "Video is analysed in your browser and never uploaded." },
} satisfies Record<string, T>;

/**
 * The rail on the right: one bud per chapter, in page order. Ids are element ids.
 * A `sub` stop is a part of the timeline, where one of its stages opens up to explain how something works.
 */
export const chapters: { id: string; label: T; sub?: boolean }[] = [
  { id: "top", label: { zh: "花园", en: "Garden" } },
  { id: "show", label: { zh: "展览现场", en: "At the show" } },
  { id: "sentivora", label: { zh: "Sentivora Bloom", en: "Sentivora Bloom" } },
  { id: "luminroot", label: { zh: "Luminroot Veil", en: "Luminroot Veil" } },
  { id: "velcryn", label: { zh: "Velcryn Lure", en: "Velcryn Lure" } },
  { id: "story", label: { zh: "迭代经历", en: "How it grew" } },
  { id: "pool", label: { zh: "情绪积分池", en: "Emotion pool" }, sub: true },
  { id: "pads", label: { zh: "控制台", en: "Console" }, sub: true },
  { id: "screens", label: { zh: "两块圆屏", en: "Two round screens" }, sub: true },
  { id: "design", label: { zh: "成品架构", en: "As built" }, sub: true },
  { id: "credits", label: { zh: "致谢", en: "Credits" } },
];

/** Counted from python_host/ui/device_registry.json and the firmware folders. */
export const facts: { n: string; label: T }[] = [
  { n: "03", label: { zh: "种机械花", en: "mechanical species" } },
  { n: "05", label: { zh: "类 ESP32 节点", en: "kinds of ESP32 node" } },
  { n: "09", label: { zh: "个舵机", en: "servos" } },
  { n: "04", label: { zh: "种情绪状态", en: "moods" } },
];

export const emotions: { id: HumanEmotion; label: T }[] = [
  { id: "happy", label: { zh: "微笑", en: "Smile" } },
  { id: "surprise", label: { zh: "惊讶", en: "Gasp" } },
  { id: "angry", label: { zh: "皱眉", en: "Frown" } },
  { id: "sad", label: { zh: "难过", en: "Sad" } },
];

export const states = {
  BLOOM: { zh: "开花", en: "Bloom" },
  ALERT: { zh: "警觉", en: "Alert" },
  SOOTHE: { zh: "安抚", en: "Soothe" },
  REST: { zh: "休眠", en: "Rest" },
} satisfies Record<string, T>;

export const specimens = [
  {
    id: "sentivora" as const,
    name: "Sentivora Bloom",
    label: {
      zh: "成簇生长的花，会追踪附近的动静。有些花心像眼睛，盯着闯入者。它们像同一个生命那样反应：好奇、谨慎，清醒得让人发毛。周围没人的时候，它们喜欢休息。",
      en: "A cluster-growing flower that tracks nearby movement. Some bear eye-like centers that watch intruders and they react as one curious, cautious, and eerily aware. When there is no one around they often enjoy resting.",
    },
    build: {
      zh: "四朵树脂花，每朵底下是一对舵机，管左右和俯仰。花瓣的开合另由两个直流电机经齿轮传动：每个电机带两朵花，交叉成对。红花和粉花中央是圆形屏幕：没有人时播放 25 帧的眼睛动画，有人靠近就改为注视。",
      en: "Four resin flowers. Under each sits a pair of servos for pan and tilt. Two DC motors open and close the petals through gears, each working two flowers, paired crosswise. The red and pink ones carry a round display: alone it plays a 25-frame eye animation, and when someone comes close it looks at them.",
    },
    readout: "servo" as const,
    node: "face_track_1 · eye_anime_1 · F7OWER",
    parts: [
      { name: { zh: "圆形屏幕", en: "Round display" }, note: { zh: "GC9D01，160×160。没人时播放眼睛动画，有人靠近改为注视。", en: "GC9D01, 160×160. Plays the eye animation when alone and looks at whoever comes close." } },
      { name: { zh: "树脂花瓣", en: "Resin petals" }, note: { zh: "围着花心的一圈花瓣，跟着花头一起转。", en: "A ring of petals around the centre that turns with the head." } },
      { name: { zh: "直流电机与齿轮", en: "DC motors and gears" }, note: { zh: "一共两个电机，每个带两朵花，交叉成对。经齿轮传动：正转张开，反转合拢。", en: "Two motors in all, each working two flowers, paired crosswise. Through gears: forward opens, reverse closes." } },
      { name: { zh: "俯仰舵机", en: "Tilt servo" }, note: { zh: "让花抬头或低头。", en: "Lifts and lowers the head." } },
      { name: { zh: "水平舵机", en: "Pan servo" }, note: { zh: "让花左右转。四朵花共八个舵机。", en: "Turns the head left and right. Four flowers, eight servos." } },
      { name: { zh: "ESP32", en: "ESP32" }, note: { zh: "八个舵机由一块板驱动，负责平滑、死区和限位；屏幕和电机另有自己的节点。板子和线路都藏在木箱底座里。", en: "One board drives all eight servos and handles smoothing, deadband and limits; the displays and the motors have nodes of their own. Boards and wiring were hidden in the wooden box base." } },
    ],
  },
  {
    id: "luminroot" as const,
    name: "Luminroot Veil",
    label: {
      zh: "一朵硕大的浅色花，花尖泛蓝，在黑暗里微微发光。静止时它是盛开的，受到威胁就把自己封闭起来，归于沉寂。",
      en: "A large, pale flower tipped in blue that glows softly in darkness. When at rest it shows a bloomed state but when threatened, it seals itself shut, vanishing into stillness.",
    },
    build: {
      zh: "舵机竖直装在花茎旁，摆臂带着一根竖直连杆上下走：连杆上推，花瓣张开；下拉，花合拢。花瓣每次只走一度，步速随情绪变化：警觉时 8 毫秒一步，休眠时 28 毫秒一步。对它皱眉试试。",
      en: "The servo stands upright beside the stem and its horn moves a vertical push rod: rod up, the petals open; rod down, the flower is pulled shut. Petals move one degree at a time and the pace depends on mood: 8 ms a step when alert, 28 ms at rest. Try frowning at it.",
    },
    readout: "petal" as const,
    node: "sue_1",
    parts: [
      { name: { zh: "花瓣", en: "Petals" }, note: { zh: "浅色，花尖泛蓝。静止时张开，警觉时合上。", en: "Pale, tipped in blue. Open at rest, shut when alert." } },
      { name: { zh: "圆形屏幕", en: "Round display" }, note: { zh: "GC9A01，240×240。这只眼睛不在花心，放在花脚下的土壤上；只重画眼睛所在的那一块。", en: "GC9A01, 240×240. The eye is not in the flower's heart: it lies on the soil at its foot. Only the patch around it is redrawn." } },
      { name: { zh: "竖直连杆", en: "Push rod" }, note: { zh: "上推开花，下拉合拢，再由短连杆分给每一片花瓣。", en: "Up opens, down shuts; short links pass the motion to every petal." } },
      { name: { zh: "舵机", en: "Servo" }, note: { zh: "竖直安装。每次只走一度，8 到 28 毫秒一步。", en: "Mounted upright. One degree at a time, 8 to 28 ms a step." } },
      { name: { zh: "ESP32", en: "ESP32" }, note: { zh: "舵机和屏幕共用一块板，藏在木箱底座里。收到 /state 换步速，也收 /open 和 /speed。", en: "One board for servo and display, hidden in the box base. /state changes the pace; it also takes /open and /speed." } },
    ],
  },
  {
    id: "velcryn" as const,
    name: "Velcryn Lure",
    label: {
      zh: "一圈红色触须围着纠缠的花心，整株绕轴转动。",
      en: "Red tendrils ring a tangled core, and the whole plant turns on its axis.",
    },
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
      { name: { zh: "ESP32", en: "ESP32" }, note: { zh: "藏在木箱底座里。收 /motion 和 /motor 指令，非阻塞地驱动电机。", en: "Hidden in the box base. Takes /motion and /motor commands and drives the motor without blocking." } },
    ],
  },
];

export const emotionNames: Record<HumanEmotion, T> = {
  happy: { zh: "开心", en: "happy" },
  surprise: { zh: "惊讶", en: "surprise" },
  angry: { zh: "生气", en: "angry" },
  fear: { zh: "害怕", en: "fear" },
  disgust: { zh: "厌恶", en: "disgust" },
  sad: { zh: "难过", en: "sad" },
  neutral: { zh: "平静", en: "neutral" },
};

/* ------------------------------------------------------------------ Emotion pool */

export const pool = {
  kicker: { zh: "情绪积分池", en: "Emotion pool" },
  /** The number of seconds is worked out on the page from the sliders. */
  title: { zh: "笑 6 秒，花开 {n} 秒", en: "Smile for 6 s, bloom for {n} s" },
  over: { zh: "笑 6 秒，花开超过 {n} 秒", en: "Smile for 6 s, bloom for over {n} s" },
  never: { zh: "笑 6 秒，花没有开", en: "Smile for 6 s, and no bloom" },
  body: {
    zh: "表情识别每一次给出的结果都在跳，直接拿去驱动电机，花会抽搐。所以花不对单次识别做反应。每隔 0.6 秒，主机把这一次看到的表情加进一个会漏的池子：开花、警觉、安抚各有一池，水位最高的那一池才有资格换状态。",
    en: "Expression scores jump on every reading, and wiring them straight to motors makes the flowers twitch. So the flowers never react to a single reading. Every 0.6 seconds the host adds what it just saw to a leaking pool. Bloom, alert and soothe each have one, and only the fullest may change the garden's state.",
  },
  formula: { zh: "水位 ← 水位 × {d} ＋ 这一次的表情", en: "level ← level × {d} + this reading" },
  chart: {
    simulated: { zh: "模拟", en: "Simulation" },
    axis: { zh: "纵轴：水位，对数刻度", en: "Vertical: pool level, log scale" },
    sees: { zh: "摄像头看到的表情", en: "What the camera sees" },
    calm: { zh: "平静", en: "Calm" },
    smile: { zh: "笑 6 秒", en: "Smile, 6 s" },
    smileShort: { zh: "笑", en: "Smile" },
    smiling: { zh: "在笑", en: "Smiling" },
    state: { zh: "花的状态", en: "State of the garden" },
    enter: { zh: "进入开花", en: "enter bloom" },
    exit: { zh: "退出开花", en: "leave bloom" },
    bloomPool: { zh: "开花池", en: "Bloom pool" },
    soothePool: { zh: "安抚池", en: "Soothe pool" },
    seconds: { zh: "秒", en: "s" },
    alt: { zh: "模拟曲线：平静 9 秒，笑 6 秒，再平静。开花池迅速升高，笑停以后缓慢回落，花在水位跌破退出线之前一直开着。", en: "Simulated curves: calm for 9 seconds, a 6 second smile, then calm. The bloom pool rises fast and drains slowly after the smile; the flowers stay open until it falls below the exit line." },
  },
  personality: { zh: "三种性格", en: "Three temperaments" },
  personalities: {
    safe: { zh: "安全", en: "Safe" },
    balanced: { zh: "平衡", en: "Balanced" },
    dramatic: { zh: "戏剧", en: "Dramatic" },
  },
  sliders: {
    decay: { zh: "每一步留下", en: "Kept each step" },
    enter: { zh: "进入线", en: "Enter line" },
    exit: { zh: "退出线", en: "Exit line" },
  },
  enterNote: { zh: "开花和警觉按进入线的 0.72 倍进入，现在是 {v}。", en: "Bloom and alert enter at 0.72 of the enter line, now {v}." },
  reset: { zh: "恢复原值", en: "Reset" },
  note: {
    zh: "曲线是用装置代码的浏览器移植版当场算的：每 0.6 秒一步，平静的置信度取 0.7，笑取 0.8。这是模拟，不是展览现场的记录。拖动参数，旁边的花也会换成这种性格。",
    en: "The curves are computed here by a browser port of the installation's code: one step every 0.6 seconds, calm at 0.7 confidence and the smile at 0.8. It is a simulation, not a record from the show. The flowers beside it take on whatever temperament you set.",
  },
  mechanisms: [
    {
      name: { zh: "有损积分", en: "Leaky integration" },
      how: { zh: "一阶低通：每一步留下 88%，时间常数约 4.7 秒。", en: "A first-order low-pass: 88% is kept each step, a time constant of about 4.7 s." },
      looks: { zh: "有记忆，看一眼不会变。", en: "It has memory. One glance changes nothing." },
    },
    {
      name: { zh: "迟滞", en: "Hysteresis" },
      how: { zh: "开花和警觉过 1.30 进入，低于 1.00 才退出；安抚过 1.80 进入。", en: "Bloom and alert enter above 1.30 and only leave below 1.00. Soothe enters above 1.80." },
      looks: { zh: "开了就不轻易合上。", en: "Once open, it doesn't close lightly." },
    },
    {
      name: { zh: "冲击项", en: "Shock term" },
      how: { zh: "开花和警觉类的表情，置信度超过 0.35 就放大，放大以后仍然进池子。", en: "Bloom and alert expressions are amplified above 0.35 confidence, and still go through the pool." },
      looks: { zh: "明显的笑两步就开，也就是 1.2 秒；拿不准的笑要 2.4 秒。", en: "A clear smile opens it in two steps, 1.2 s. An uncertain one takes 2.4 s." },
    },
    {
      name: { zh: "抑制", en: "Inhibition" },
      how: { zh: "强烈表情出现时，安抚池再少 12%。", en: "A strong expression takes a further 12% off the soothe pool." },
      looks: { zh: "一激动，平静就让位。", en: "Excitement pushes calm aside." },
    },
    {
      name: { zh: "确认", en: "Confirmation" },
      how: { zh: "换状态至少要连续两步都成立。", en: "A change of state has to hold for at least two steps in a row." },
      looks: { zh: "单独一次认错，花不会抽动。", en: "One wrong reading doesn't make it twitch." },
    },
  ],
  mechHead: { zh: ["机制", "代码里怎么做", "花看起来怎样"], en: ["Mechanism", "In the code", "What you see"] },
  mechTitle: { zh: "快点燃，慢冷静", en: "Quick to light, slow to calm" },
  mechBody: {
    zh: "这是为这座花园设计的一套参数，用到的都是成熟的办法：衰减、阈值和情绪之间的抑制。明显的笑 1.2 秒就能开花，笑停以后，花还要十几秒才平静下来。",
    en: "These parameters were tuned for this garden out of well-known pieces: decay, thresholds and inhibition between emotions. A clear smile opens the flowers in 1.2 seconds, and after it stops they take ten seconds or more to calm down.",
  },
  stateNow: { zh: "花的状态", en: "State" },
  live: { zh: "现在的池子", en: "The pools right now" },
  liveBody: { zh: "用页面底部的表情按钮，或者打开摄像头。池子每 0.6 秒走一步，节拍来自控制台对主机的轮询。", en: "Use the expression buttons at the bottom of the page, or your camera. The pools take a step every 0.6 seconds, a beat set by the dashboard polling the host." },
  level: { zh: "水位", en: "Level" },
  osc: { zh: "发给花的指令", en: "Commands to the flowers" },
  sees: { zh: "它看到", en: "It sees" },
  nobody: { zh: "没有人", en: "nobody" },
  liveNote: {
    zh: "这里运行的是装置代码的浏览器移植版，没有连接真实硬件。",
    en: "This is a browser port of the installation's code. No hardware is connected.",
  },
};

export const speeds = {
  kicker: { zh: "一个公式，三种速度", en: "One formula, three speeds" },
  title: { zh: "头和眼睛立刻跟上，心情慢慢才变", en: "Head and eyes follow at once. The mood takes its time" },
  body: {
    zh: "“每一步只走完差距的一部分”，这个一阶公式在装置里出现了三次，快慢相差一百多倍。在下面的轨道上左右移动鼠标或手指，三个点会按各自的节拍追上来。",
    en: "“Cover a fraction of what is left at every step.” This first-order rule appears three times in the installation, at speeds more than a hundred times apart. Move your pointer or finger along the track and three dots chase it, each at its own beat.",
  },
  rows: [
    { id: "head" as const, name: { zh: "转头", en: "Head" }, where: { zh: "舵机固件", en: "servo firmware" }, rule: { zh: "每 20 毫秒走完差距的 40%，一步最多 4°", en: "40% of the gap every 20 ms, at most 4° a step" }, tau: { zh: "约 0.04 秒", en: "about 0.04 s" } },
    { id: "eye" as const, name: { zh: "眼神", en: "Gaze" }, where: { zh: "莲花的圆屏", en: "the lotus display" }, rule: { zh: "每 33 毫秒走完差距的 18%", en: "18% of the gap every 33 ms" }, tau: { zh: "约 0.17 秒", en: "about 0.17 s" } },
    { id: "mood" as const, name: { zh: "心情", en: "Mood" }, where: { zh: "主机的情绪池", en: "the pool on the host" }, rule: { zh: "每 0.6 秒，水位留下 88%", en: "88% of the level kept every 0.6 s" }, tau: { zh: "约 4.7 秒", en: "about 4.7 s" } },
  ],
  track: { zh: "在这里移动", en: "Move here" },
  tau: { zh: "时间常数", en: "Time constant" },
  note: {
    zh: "三处常数都来自代码。把它们放在一起比较，是整理这份作品集时的归纳，设计笔记里没有这样写。",
    en: "All three constants come from the code. Setting them side by side is a reading made while preparing this portfolio; the design notes never put it this way.",
  },
};

/* ------------------------------------------------------------------ Design and build */

type Box = { title: T; lines?: T[]; kind?: "main" | "ghost" };
const box = (zh: string, en: string, lines: [string, string][] = [], kind?: "main" | "ghost"): Box => ({ title: { zh, en }, lines: lines.map(([z, e]) => ({ zh: z, en: e })), kind });

export const design = {
  kicker: { zh: "设计稿与成品", en: "Design and build" },
  title: { zh: "三张设计稿，和最后跑起来的那一版", en: "Three sketches, and the version that ran" },
  intro: {
    zh: "它们放在这条时间线上各自的位置，这是第一张。图都按我在设计阶段写的流程图重画，内容是当时的；没有做出来的部分用虚线标出。",
    en: "They sit at their own places along this timeline, and this is the first. All are redrawn from the flowcharts I wrote during design, with their original content. Dashed boxes were never built.",
  },
  marchTitle: { zh: "三月的两张设计稿", en: "Two sketches from March" },
  builtTitle: { zh: "最后跑起来的那一版", en: "The version that ran" },
  ghost: { zh: "没有进入成品", en: "Not built" },

  loop: {
    fig: { zh: "图 1 · 学期初", en: "Fig. 1 · Start of term" },
    title: { zh: "最早的回路", en: "The first loop" },
    steps: [
      box("观众", "Visitor", [["身体在场：走进来，触摸，移动", "Embodied: enters, touches, moves"]]),
      box("输入层", "Input layer", [["手机和传感器：陀螺仪、距离、触摸", "Phone and sensors: gyro, distance, touch"]]),
      box("机器的“灵魂”", "The machine's “soul”", [["判断来意，是粗暴还是温柔", "Reads intention: aggressive or gentle"], ["决定情绪：开花、退缩、脉动", "Picks a mood: bloom, withdraw, pulse"]]),
      box("花的身体", "The body", [["3D 打印的花、灯光、投影", "3D-printed flower, light, projection"]]),
    ],
    back: { zh: "观众对回应再作出反应，回路继续", en: "The visitor reacts to the feedback and the loop continues" },
    caption: {
      zh: "这是早期设想：输入还是手机和触摸传感器，用 Wekinator 判断来意，输出包括灯光和投影。后来输入收敛成一只摄像头，输出收敛成花本身。回路留了下来。",
      en: "An early concept: input was still a phone and touch sensors, Wekinator judged intention, and output included light and projection. Later the input narrowed to one camera and the output to the flowers themselves. The loop stayed.",
    },
  },

  energy: {
    fig: { zh: "图 2 · 3 月", en: "Fig. 2 · March" },
    title: { zh: "情绪能量池", en: "The emotion energy pool" },
    input: box("带噪声的输入", "Noisy input", [["ViT 的表情分数，高频、起伏", "Raw ViT emotion scores, fast and fluctuating"]]),
    add: box("＋ 积累", "+ Accumulation", [["分数随时间累加", "Score gained over time"]]),
    pool: box("情绪能量池", "Emotion energy pool", [["当前的内部状态", "The current internal state"]], "main"),
    leak: box("－ 持续泄漏", "− Continuous leak", [["人移开视线，能量消退", "Energy fades when the visitor looks away"]]),
    out: box("平滑的输出", "Smooth output", [["交给状态机", "To the state machine"]]),
    caption: {
      zh: "设计稿里叫它有损积分器（Leaky Integrator）。成品里就是紧接在后面的那一行公式。",
      en: "The sketch calls it a leaky integrator. In the build it is the one-line formula that comes right after this.",
    },
  },

  draft: {
    fig: { zh: "图 3 · 3 月 30 日的设计稿", en: "Fig. 3 · The design of 30 March" },
    title: { zh: "快慢脑", en: "Fast and slow brain" },
    slow: { zh: "慢脑（大脑）", en: "Slow brain (cerebrum)" },
    fast: { zh: "快脑（小脑）", en: "Fast brain (cerebellum)" },
    slowBoxes: [
      box("摄像头，全局视野", "Camera, global view", [], "ghost"),
      box("视觉语言模型", "Vision-language model", [["LLaVA / Qwen-VL，复杂情绪判断", "LLaVA / Qwen-VL for complex emotional decisions"], ["异步抽帧", "Asynchronous frame sampling"]], "ghost"),
      box("语义标签", "Semantic tags", [["可扩展到 12 种以上：好奇、害羞、焦躁、无聊", "Expandable past 12: curious, shy, agitated, bored"]], "ghost"),
    ],
    fastBoxes: [
      box("摄像头，中心视野", "Camera, centre view"),
      box("感知管线", "Perception pipeline", [["OpenCV / ViT：人脸追踪与表情", "OpenCV / ViT: face tracking and expression"]]),
    ],
    fastSide: [
      box("嫉妒群体算法", "Jealousy swarm algorithm", [], "ghost"),
      box("控制台与录制", "Dashboard and recording", [["动作序列编辑，数据打标签", "Sequence editor and data labelling"]]),
    ],
    arbiter: box("OSC 服务与中央仲裁", "OSC server and central arbiter", [["状态机、单向打断、动作队列", "State machine, one-way interrupt, action queue"]]),
    lan: box("局域网", "Local network", [["UDP OSC / JSON over HTTP", "UDP OSC / JSON over HTTP"]]),
    nodes: box("执行节点", "Actuator nodes", [["追踪、开合、莲花、旋转", "Tracking, opening, lotus, rotation"]]),
    caption: {
      zh: "虚线的部分没有做出来：慢脑这一支和嫉妒算法。成品里只有一只摄像头，接在右边这条快路上。仲裁、局域网和执行节点都留到了最后。",
      en: "The dashed parts were never built: the slow-brain branch and the jealousy algorithm. The build has a single camera, on the fast path at the right. The arbiter, the local network and the actuator nodes all made it to the end.",
    },
  },

  built: {
    fig: { zh: "图 4 · 成品，按现在的代码画", en: "Fig. 4 · As built, drawn from the code" },
    title: { zh: "看向谁走快路，什么心情走慢路", en: "Where to look takes the fast path, how to feel the slow one" },
    visitor: box("观众", "Visitor"),
    camera: box("摄像头", "Camera", [["藏在木箱底座里", "Hidden in the base of the wooden box"]]),
    host: { zh: "主机（Python）", en: "Host (Python)" },
    lanes: [
      {
        name: { zh: "快路：看向谁", en: "Fast path: where to look" },
        boxes: [
          box("找脸", "Find faces", [["找出画面里所有的脸", "Every face in the frame"], ["按大小加权，取一个中心", "One centre, weighted by size"]]),
          box("发坐标", "Send coordinates", [["每秒 20 次", "20 times a second"], ["移动不到画面的 1% 就不发", "Nothing sent for moves under 1% of the frame"]]),
        ],
      },
      {
        name: { zh: "慢路：什么心情", en: "Slow path: how to feel" },
        boxes: [
          box("认表情", "Read the expression", [["ViT 和 DeepFace", "ViT and DeepFace"], ["只看最大的脸，每秒最多 5 次", "The largest face only, at most 5 times a second"]]),
          box("情绪积分池", "Emotion pool", [["积累、泄漏，过线才换状态", "Accumulates, leaks, changes state across a line"], ["每 0.6 秒更新一次", "Updated every 0.6 s"]], "main"),
        ],
      },
      {
        name: { zh: "人随时能接手", en: "A person can step in" },
        boxes: [
          box("控制台网页", "Dashboard", [["看画面、分数和坐标", "Video, scores and coordinates"], ["八个滑块调花的性格", "Eight sliders for temperament"], ["二维面板手动控制", "2D pads for manual control"], ["录动作，贴情绪标签", "Record motion, label it with a mood"], ["发单条指令排错", "Single commands for debugging"]]),
        ],
      },
    ],
    arbiter: box("仲裁", "Arbiter", [["正在追踪的节点，不再收情绪指令", "A node that is tracking takes no mood commands"], ["手动操作随时能插进来，急停总会发出", "Manual control can cut in at any time; stop is always sent"]]),
    wire: { zh: "OSC over UDP，走花园自己的 WiFi", en: "OSC over UDP, on the garden's own WiFi" },
    nodesTitle: { zh: "ESP32 节点：主机只说做什么，怎么动由板子完成", en: "ESP32 nodes: the host says what, the boards work out how" },
    nodes: [
      box("转头", "Turn", [["四对舵机", "Four servo pairs"], ["Sentivora Bloom", "Sentivora Bloom"]]),
      box("开合", "Open", [["两个电机加齿轮", "Two motors and gears"], ["Sentivora Bloom", "Sentivora Bloom"]]),
      box("眼睛", "Eyes", [["跟着人看的圆屏", "Displays that follow you"], ["Sentivora Bloom", "Sentivora Bloom"]]),
      box("莲花", "Lotus", [["舵机连杆和圆屏", "Linkage and display"], ["Luminroot Veil", "Luminroot Veil"]]),
      box("旋转", "Spin", [["电机，六种动作", "Motor, six motions"], ["Velcryn Lure", "Velcryn Lure"]]),
    ],
    /** Which flower each node belongs to, and how many boxes its name spans. */
    species: [["Sentivora Bloom", 3], ["Luminroot Veil", 1], ["Velcryn Lure", 1]] as [string, number][],
    loop: { zh: "回路：花动了，观众看见，表情又变了。", en: "The loop: the flowers move, the visitor sees it, and their expression changes again." },
  },

  ideas: {
    title: { zh: "设计笔记里的控制论", en: "Cybernetics in the design notes" },
    intro: {
      zh: "这些概念都写在设计期间的笔记和讲稿里。回路和稳态的想法早于代码；衰减、进出两条线和冲击项在 3 月 16 日随代码进入仓库，对应的术语写在当天的展示讲稿里。",
      en: "Each of these is written in the notes and talks from the design period. The loop and homeostasis came before any code; decay, the two thresholds and the shock term entered the repository on 16 March, with their names in that day's presentation notes.",
    },
    head: { zh: ["概念", "设计笔记里的原文", "成品里对应什么"], en: ["Concept", "In the design notes", "In the build"] },
    rows: [
      { name: { zh: "反馈回路", en: "Feedback loop" }, quote: { zh: "早期流程图的最后一步：“Reacts to Feedback (Loop Continues)”", en: "The last step of the first flowchart: “Reacts to Feedback (Loop Continues)”" }, built: { zh: "花动了，观众的表情跟着变，摄像头再看到。", en: "The flowers move, the visitor's face changes, and the camera sees it." } },
      { name: { zh: "稳态", en: "Homeostasis" }, quote: { zh: "2 月 9 日：“Our system exhibits Homeostasis (seeking equilibrium)”", en: "9 February: “Our system exhibits Homeostasis (seeking equilibrium)”" }, built: { zh: "情绪会自己泄漏，人走后约 4 秒回到休眠。", en: "Emotion drains by itself; about 4 s after the visitor leaves the garden is at rest." } },
      { name: { zh: "一阶低通", en: "First-order low-pass" }, quote: { zh: "3 月 2 日的分支已用指数滑动平均；3 月 16 日讲稿写明“一阶低通滤波器，作为有损积分器”", en: "The 2 March branch already used an exponential moving average; the 16 March notes say “a first-order low-pass filter, as a leaky integrator”" }, built: { zh: "情绪池每一步留下 88%。", en: "The pool keeps 88% at every step." } },
      { name: { zh: "迟滞", en: "Hysteresis" }, quote: { zh: "状态图的注释：“Biological Inertia (Hysteresis)”", en: "A note on the state diagram: “Biological Inertia (Hysteresis)”" }, built: { zh: "1.30 进入，1.00 才退出。", en: "Enter at 1.30, leave only at 1.00." } },
      { name: { zh: "惊跳反射", en: "Startle reflex" }, quote: { zh: "流程图里的一支：“Startle Reflex”", en: "A branch of the flowchart: “Startle Reflex”" }, built: { zh: "冲击项：明确的表情涨得更快。", en: "The shock term: a clear expression fills the pool faster." } },
      { name: { zh: "快慢脑", en: "Fast and slow brain" }, quote: { zh: "3 月 30 日架构图：小脑管追踪，大脑是视觉语言模型", en: "The 30 March architecture: a cerebellum for tracking, a vision-language model as cerebrum" }, built: { zh: "快慢分工留下来了，“大脑”换成表情识别加积分池。", en: "The split survived; expression recognition and the pool became the brain." } },
    ],
    after: {
      title: { zh: "事后回看", en: "In hindsight" },
      body: {
        zh: "还有三个说法很贴切，但它们是事后的解读，设计笔记里没有：二阶控制论，研究“正在观察的系统”，对应花看人、人也在看花；机器人学里的分层架构，快速反应和较慢的决策分开，中间有一层协调；赢者通吃，情绪之间竞争，最强的说了算，MIT 的情感机器人 Kismet 也用这个办法。",
        en: "Three more descriptions fit well, but they are readings made afterwards and are not in the design notes: second-order cybernetics, the study of observing systems, for flowers that watch people who watch them; the layered architectures of robotics, with fast reaction and slower decision kept apart and a layer to coordinate them; and winner-take-all, where emotions compete and the strongest decides, as in MIT's sociable robot Kismet.",
      },
    },
  },
};

/* ------------------------------------------------------------------ Console pads */

export const pads = {
  kicker: { zh: "控制台", en: "Console" },
  title: { zh: "一次拖动，同时改角度和速度", en: "One drag sets angle and speed together" },
  body: {
    zh: "布展时调花的不只我一个人。控制台要让不写代码的美术队友也能在现场把动作调到满意，所以关键参数没有排成一列滑块，而是做成用一根手指拖的二维面板。设计页里写的是“模仿 iOS 摄影风格的 2D 面板”。下面四块面板都接在旁边的花上。",
    en: "I wasn't the only one tuning flowers during the build. The console had to let teammates from the art side, who don't write code, get a motion right on site. So the key parameters are not a column of sliders but 2D pads you drag with one finger. The design page asks for “2D panels in the style of the iOS camera”. The four pads below are wired to the flowers beside them.",
  },
  tabs: [
    {
      id: "petal" as const,
      label: { zh: "开合 × 步速", en: "Open × pace" },
      node: "sue_1 · /open + /speed",
      x: { zh: "开合", en: "Open" },
      y: { zh: "步速", en: "Pace" },
      hint: { zh: "横向是开合 0 到 100%，纵向是步速，越往上越快。两个值一起发出。", en: "Across is how far it opens, 0 to 100%. Up is faster. Both values leave together." },
      release: { zh: "松手：停在原处", en: "On release: stays put" },
    },
    {
      id: "gaze" as const,
      label: { zh: "眼神", en: "Gaze" },
      node: "sue_1 · /eye/look",
      x: { zh: "左右", en: "Across" },
      y: { zh: "上下", en: "Up" },
      hint: { zh: "拖动时，莲花脚下那只眼睛跟着看过去。", en: "The eye at the foot of the lotus looks where you drag." },
      release: { zh: "松手：眼睛回正", en: "On release: the eye recentres" },
    },
    {
      id: "head" as const,
      label: { zh: "转头", en: "Head" },
      node: "face_track_1 · /flower1…4",
      x: { zh: "水平", en: "Pan" },
      y: { zh: "俯仰", en: "Tilt" },
      hint: { zh: "手指一按上面板，系统就从自动追踪切到手动，不用先找开关。", en: "Touching the pad takes over from face tracking at once. There is no switch to find first." },
      release: { zh: "松手：停在原处", en: "On release: stays put" },
    },
    {
      id: "motor" as const,
      label: { zh: "直流电机", en: "DC motors" },
      node: "F7OWER · /motor1 + /motor2",
      x: { zh: "电机 1", en: "Motor 1" },
      y: { zh: "电机 2", en: "Motor 2" },
      hint: { zh: "展览现场那一版的映射：横向是电机 1，纵向是电机 2，一个电机带两朵花。中心附近是死区，推出去才转。", en: "The mapping used at the show: across is motor 1, up is motor 2, and each motor works two flowers. Around the centre is a dead zone; push out and it turns." },
      release: { zh: "松手：归零，电机停转", en: "On release: back to zero, motors stop" },
    },
  ],
  resume: { zh: "交还给人脸追踪", en: "Hand back to tracking" },
  manual: { zh: "手动", en: "Manual" },
  rule: {
    zh: "松手以后怎样，看这块面板控制的是什么：控制速度的归零，控制位置的保持。",
    en: "What happens on release depends on what the pad controls: speed goes back to zero, position holds.",
  },
  touchesTitle: { zh: "面板之外的几处用心", en: "Other small decisions" },
  touches: [
    { name: { zh: "像照镜子", en: "Like a mirror" }, text: { zh: "预览画面左右翻转，发出的追踪坐标同步反转。", en: "The preview is mirrored, and the tracking coordinates are flipped to match." } },
    { name: { zh: "三种性格", en: "Three temperaments" }, text: { zh: "安全、平衡、戏剧三个预设，再用八个滑块细调。", en: "Safe, balanced and dramatic presets, then eight sliders for fine tuning." } },
    { name: { zh: "录动作", en: "Recording" }, text: { zh: "动作可以贴上情绪标签存下来，没接硬件也能录。", en: "Motions are saved with a mood label, and can be recorded with no hardware attached." } },
    { name: { zh: "出错看得见", en: "Visible failures" }, text: { zh: "没发出去的指令也进日志，并写明原因。", en: "Commands that were not sent are logged too, with the reason." } },
  ],
  note: { zh: "网页控制台里是同一套面板，接的是这座 3D 花园。", en: "The web console has the same pads, wired to this 3D garden." },
};

/* ------------------------------------------------------------------ Two round screens */

export const screens = {
  kicker: { zh: "两块圆屏", en: "Two round screens" },
  title: { zh: "只重画眼睛，不重画屏幕", en: "Redraw the eye, not the screen" },
  body: {
    zh: "两块屏的难点不一样：莲花那块缺内存，Sentivora 那块缺驱动。",
    en: "The two screens had different problems. The lotus was short of memory, and Sentivora's had no driver.",
  },
  rows: { hard: { zh: "难点", en: "Problem" }, did: { zh: "做法", en: "What I did" }, plus: { zh: "另外加上", en: "Added" } },
  lotus: {
    name: { zh: "莲花的眼睛", en: "The lotus eye" },
    chip: "GC9A01 · 240×240",
    hard: { zh: "直接画整屏会撕裂，整屏画布又放不进内存。", en: "Drawing straight to the screen tore, and a full-screen canvas did not fit in memory." },
    did: { zh: "只重画眼睛所在的 136×144，先在内存里画好，再一次推上去。", en: "Only the 136×144 patch around the eye is redrawn: drawn in memory first, then pushed in one go." },
    plus: { zh: "眼神平滑、眨眼、呼吸、瞳孔自转。", en: "Gaze smoothing, blinking, breathing and a slowly circling pupil." },
  },
  senti: {
    name: { zh: "Sentivora 的眼睛", en: "Sentivora's eyes" },
    chip: "GC9D01 · 160×160",
    hard: { zh: "TFT_eSPI 官方版没有这个型号的驱动。", en: "Stock TFT_eSPI has no driver for this panel." },
    did: { zh: "把 GC9D01 驱动移植并整合进 TFT_eSPI 和 LVGL，画面分小段推送，每段 2 KB。", en: "Ported and integrated a GC9D01 driver into TFT_eSPI and LVGL; frames are pushed in 2 KB pieces." },
    plus: { zh: "OSC 追踪、三种模式、把图片转成 RGB565 的脚本。", en: "OSC tracking, three modes and a script that converts images to RGB565." },
  },
  demo: { zh: "虚线框是每一帧真正重画的范围。移动鼠标，眼睛会跟着看。", en: "The dashed frame is all that is redrawn each frame. Move your pointer and the eye follows." },
  memTitle: { zh: "一块画布占多少内存", en: "Memory for one canvas" },
  mem: [
    { label: { zh: "整屏 240×240", en: "Full screen, 240×240" }, bytes: 115200, kind: "full" as const, save: null },
    { label: { zh: "只画眼睛 136×144", en: "Eye patch, 136×144" }, bytes: 39168, kind: "patch" as const, save: { zh: "少 66%", en: "66% less" } },
    { label: { zh: "程序里开了两块", en: "Two are allocated" }, bytes: 78336, kind: "two" as const, save: { zh: "合计少 32%", en: "32% less in total" } },
  ],
  bytes: { zh: "字节", en: "bytes" },
  credit: {
    zh: "眼睛动画改自 Adafruit 的 Uncanny Eyes（Phil Burgess 编写，Bodmer 移植到 TFT_eSPI）。GC9D01 的初始化表来自公开的移植，我做的是移植、整合和上面这些扩展。",
    en: "The eye animation is adapted from Adafruit's Uncanny Eyes (written by Phil Burgess, ported to TFT_eSPI by Bodmer). The GC9D01 init table comes from a public port; my part is the porting, the integration and the additions above.",
  },
  eyeseed: {
    zh: "每改一次图案都要重新烧录，所以我做了 EyeSeed：美术队友在浏览器里直接预览固件用的图片文件。",
    en: "Every artwork change meant reflashing, so I built EyeSeed: the art team previews the firmware's image files in a browser.",
  },
  driver: { zh: "GC9D01 驱动仓库", en: "GC9D01 driver repository" },
};

/* ------------------------------------------------------------------ Show, story, credits */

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
  /** A second paragraph, for a point that needs room. */
  more?: T;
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
      zh: "第一版 README 只写了一件事：看见人，花就打开并跟着转；人走了，花就合上。OpenCV 找脸，PID 控制两个舵机，指令走 OSC。",
      en: "The first README promised one thing: see a person, open and follow; lose them, close. OpenCV found the face, PID drove two servos, and commands went over OSC.",
    },
    more: {
      zh: "PID 假设花转过去以后，脸会在画面里移向中心，也就是相机要跟着花一起转。相机固定时，花怎么转偏差都不会变小：用那一版的代码模拟，脸偏 50 像素，约 0.4 秒舵机就被推到极限。固定的相机给不了反馈，PID 在这里不合适。两周后，队友做的八舵机底座改为把人脸位置直接换算成角度；3 月 16 日起由主机发坐标，ESP32 负责平滑、死区和限位。",
      en: "PID assumes that once the flower turns, the face moves towards the centre of the picture, which means the camera has to turn with the flower. With a fixed camera no amount of turning shrinks the error: simulating that version's code, a face 50 pixels off centre drives the servo to its limit in about 0.4 s. A fixed camera gives no feedback, so PID does not fit here. Two weeks later a teammate's eight-servo base mapped face position straight to angle instead. From 16 March the host sends coordinates and the ESP32 handles smoothing, deadband and limits.",
    },
    links: [["README v1", `${GH}/blob/a366065/README.md`], ["94c3111", `${GH}/commit/94c3111`], ["05cbea2", `${GH}/commit/05cbea2`]],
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
        text: {
          zh: "想用摄像头画面和电机记录训练一个世界模型。算力和干净数据都不够，线会缠住，舵机会互相碰撞，花会撞上桌面，一个学期内闭不上训练回路。",
          en: "The plan was a world model trained on camera feeds and motor logs. There was too little compute and clean data, cables tangled, servos could collide and flowers hit the table, so the training loop could not be closed within a semester.",
        },
      },
      {
        name: { zh: "快慢脑", en: "Fast and slow brain" },
        text: {
          zh: "人脸追踪做快速反应层，视觉语言模型做高层决策。在一台普通笔记本上持续跑视觉语言模型，延迟对实时装置来说不可接受。",
          en: "Face tracking as the fast reactive layer and a vision-language model for high-level decisions. Running that model continuously on an ordinary laptop was too slow for a real-time installation.",
        },
      },
      {
        name: { zh: "情绪积分池", en: "Emotion pool" },
        text: {
          zh: "ViT 和 DeepFace 只提供表情线索，积分和衰减把它们攒成四个状态，再变成轻量的 OSC 指令。八种性格收成四种情绪；快慢分工留了下来，“大脑”换成了表情识别加积分池。它跑进了展厅。",
          en: "ViT and DeepFace only supply expression cues; integration and decay pool them into four states sent as light OSC commands. Eight personalities became four moods. The fast and slow split survived, with expression recognition and the pool as the brain, and this one made the show.",
        },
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
      zh: "展示要求不能露出电脑，摄像头也藏在木箱底座里。第二天，主机在箱子里闷到过热关机。换上一台 MacBook 接管，它连不上箱子里的 USB 摄像头，就临时用手机摄像头接力，展览得以继续。ESP32 没有重刷，也没有重新接线，因为大脑和身体本来就是分开的。",
      en: "The computer had to stay out of sight, and the camera was hidden in the base of the wooden box. On day two the host overheated inside its box and shut down. A MacBook took over. It couldn't reach the USB camera in the box, so a phone camera stood in for it and the show went on. No ESP32 was reflashed or rewired, because brain and body were already separate.",
    },
    image: { src: "/media/20_watching_together.webp", alt: { zh: "观众围在装置前", en: "Visitors gathered at the installation" } },
  },
];

export const timelineIntro = {
  title: { zh: "它是怎么长成的", en: "How it grew" },
  body: {
    zh: "往下滚动，旁边的花园会一步一步长出来。走到关键的几步，当时的设计稿和原理会弹出来；看完它退到一旁，花园接着长。画面是示意，内容整理自我各个时期写的 README。",
    en: "Scroll and the garden beside you grows step by step. At the key stages the sketches and the workings of that moment pop up; once read they step aside and the garden goes on growing. The picture is illustrative; the story comes from the READMEs I wrote along the way.",
  },
};

export const credits = {
  title: { zh: "五个人，一座花园", en: "Five people, one garden" },
  team: "Emma Su, Huanrui Cao, Kaitlyn Ly, Sawsan Al Sharafa, Xiwei Ma",
  role: {
    zh: "我负责感知与控制软件、情绪算法、控制面板、ESP32 固件整合，以及眼睛屏幕的驱动移植和配套工具。队友提供的原始固件保留在仓库的 original 目录。",
    en: "I built the perception and control software, the emotion algorithm, the control panel, the ESP32 firmware integration, and the driver port and tools for the eye displays. Teammates' original sketches are kept in the repository's original folder.",
  },
  consoleTitle: { zh: "亲手操作这座花园", en: "Take the controls" },
  consoleBody: { zh: "布展时用的控制台也搬到了网页上。拖动舵机、切换动作、录一段编舞，3D 花会照做。", en: "The control panel from the build now runs on the web. Move servos, trigger motions or record a sequence, and the 3D flowers follow." },
  thanks: {
    zh: "眼睛动画基于 Adafruit Uncanny Eyes 与 TFT_eSPI 二次开发。表情识别使用 yst007/vit-emotion 权重。",
    en: "Eye animation builds on Adafruit Uncanny Eyes and TFT_eSPI. Expression recognition uses the yst007/vit-emotion weights.",
  },
  meta: {
    zh: "互动装置，2026。约克大学 DATT 3700 课程作品，入选 YES!! Year End Showcase。",
    en: "Interactive installation, 2026. Made in DATT 3700 at York University and selected for the YES!! Year End Showcase.",
  },
  repo: { zh: "源码", en: "Source code" },
  showcase: { zh: "展览页面", en: "Showcase page" },
};
