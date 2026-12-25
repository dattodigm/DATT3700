import type { Device, FaceAPIResponse, MotionSequence, NodeType } from "./types";
import { DEVICES, getSim } from "./garden/sim";
import { HUMAN_EMOTIONS } from "./garden/reactor";
import { startWebcam, stopWebcam } from "./garden/webcam";
import { fetchJSON, postJSON } from "./utils";

/**
 * The console talks to one of two backends. By default everything runs against the
 * in-browser twin. Build with NEXT_PUBLIC_API_MODE=live to use the Flask host
 * (see next.config.ts for the proxy).
 */
export const LIVE = process.env.NEXT_PUBLIC_API_MODE === "live";

export type OscArgs = (number | string)[];
export interface DevicesResponse {
  devices: Device[];
  selected: string | null;
  emotion_targets: string[];
}
export interface SequenceRef {
  label: string;
  name: string;
}
export type NewDevice = { name: string; ip: string; port: number; node_type: NodeType };

interface Backend {
  devices(): Promise<DevicesResponse>;
  scan(): Promise<void>;
  addDevice(d: NewDevice): Promise<void>;
  selectDevice(name: string): Promise<void>;
  setEmotionTargets(names: string[]): Promise<void>;
  /** Resolves to false when the target did not accept the address. */
  send(target: string, address: string, args: OscArgs): Promise<boolean>;
  faces(): Promise<FaceAPIResponse>;
  startCamera(index: number): Promise<void>;
  stopCamera(): Promise<void>;
  cameras(): Promise<number[]>;
  cameraState(): Promise<{ running: boolean; index: number }>;
  sequences(): Promise<SequenceRef[]>;
  loadSequence(ref: SequenceRef): Promise<MotionSequence>;
  saveSequence(s: MotionSequence): Promise<void>;
}

const live: Backend = {
  devices: () => fetchJSON("/api/devices"),
  scan: () => postJSON("/api/devices/scan", { mode: "auto" }),
  addDevice: (d) => postJSON("/api/osc/target", d),
  selectDevice: (name) => postJSON("/api/devices/select", { name }),
  setEmotionTargets: (names) => postJSON("/api/devices/emotion_targets", { names }),
  async send(target, address, args) {
    const res = await postJSON<{ sent: boolean }>("/api/osc/raw", { target, address, args, source: "manual" });
    return res.sent;
  },
  faces: () => fetchJSON("/api/faces"),
  startCamera: (index) => postJSON("/api/camera/start", { index }),
  stopCamera: () => postJSON("/api/camera/stop", {}),
  cameras: async () => (await fetchJSON<{ cameras: number[] }>("/api/cameras")).cameras,
  cameraState: () => fetchJSON("/api/camera/state"),
  sequences: async () => (await fetchJSON<{ items: SequenceRef[] }>("/api/sequences/list")).items,
  loadSequence: async ({ label, name }) =>
    (await fetchJSON<{ sequence: MotionSequence }>(`/api/sequences/load?label=${encodeURIComponent(label)}&name=${encodeURIComponent(name)}`)).sequence,
  saveSequence: (s) => postJSON("/api/sequences/save", s),
};

/** Ships with the console so the player has something to show before anything is recorded. */
const GREETING: MotionSequence = {
  label: "demo",
  name: "greeting",
  duration: 7000,
  created_at: "2026-03-25T00:00:00.000Z",
  events: [
    { timestamp: 0, type: "servo", target: "sue_1", address: "/open", args: [10] },
    { timestamp: 300, type: "servo", target: "face_track_1", address: "/flower1", args: [50, 110] },
    { timestamp: 700, type: "servo", target: "face_track_1", address: "/flower2", args: [130, 110] },
    { timestamp: 1100, type: "servo", target: "face_track_1", address: "/flower3", args: [50, 150] },
    { timestamp: 1500, type: "servo", target: "face_track_1", address: "/flower4", args: [130, 150] },
    { timestamp: 2200, type: "servo", target: "sue_1", address: "/state", args: ["bloom"] },
    { timestamp: 2600, type: "motion", target: "F7OWER_kait", address: "/motion", args: [6] },
    { timestamp: 4200, type: "servo", target: "face_track_1", address: "/track/center", args: [] },
    { timestamp: 5000, type: "motion", target: "F7OWER_kait", address: "/motion", args: [5] },
    { timestamp: 7000, type: "servo", target: "sue_1", address: "/state", args: ["rest"] },
  ],
};

const STORE = "garden-sequences";
function savedSequences(): MotionSequence[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORE) ?? "[]");
    return Array.isArray(raw) ? (raw as MotionSequence[]) : [];
  } catch {
    return [];
  }
}

const extra: Device[] = [];
let selected: string | null = DEVICES[0].name;
let cameraOn = false;

const simulated: Backend = {
  async devices() {
    return { devices: [...DEVICES, ...extra], selected, emotion_targets: [...getSim().emotionTargets] };
  },
  // Every node is always reachable here; the pause only makes the scan visible.
  scan: () => new Promise((done) => setTimeout(done, 700)),
  async addDevice(d) {
    const i = extra.findIndex((e) => e.name === d.name);
    const device: Device = { ...d, label: d.name, source: "manual", emotion_enabled: false };
    if (i >= 0) extra[i] = device;
    else extra.push(device);
  },
  async selectDevice(name) {
    selected = name;
  },
  async setEmotionTargets(names) {
    const t = getSim().emotionTargets;
    t.clear();
    names.forEach((n) => t.add(n));
  },
  send: async (target, address, args) => getSim().send(target, address, args),
  async faces() {
    const s = getSim();
    const face = s.face ? { x: s.face.x, y: s.face.y } : null;
    return {
      camera_running: cameraOn,
      primary: face,
      faces: face ? [face] : [],
      perception: face ? { vit_emotion: { classes: HUMAN_EMOTIONS, scores: HUMAN_EMOTIONS.map((e) => s.scores[e]) } } : null,
      reactor: {
        flower_emotion: s.reactor.current,
        source_emotion: s.reactor.sourceEmotion ?? "-",
        source_confidence: face ? s.reactor.sourceConfidence : 0,
        source_model: s.inputSource === "webcam" ? "your camera" : "simulated visitor",
        stability: s.reactor.stability(s.now, !!face),
      },
    };
  },
  async startCamera() {
    await startWebcam();
    cameraOn = true;
  },
  async stopCamera() {
    stopWebcam();
    cameraOn = false;
  },
  cameras: async () => [0],
  cameraState: async () => ({ running: cameraOn, index: 0 }),
  sequences: async () => [GREETING, ...savedSequences()].map(({ label, name }) => ({ label, name })),
  async loadSequence({ label, name }) {
    const hit = [GREETING, ...savedSequences()].find((s) => s.label === label && s.name === name);
    if (!hit) throw new Error(`No sequence ${label}/${name}`);
    return hit;
  },
  async saveSequence(s) {
    const rest = savedSequences().filter((x) => x.label !== s.label || x.name !== s.name);
    localStorage.setItem(STORE, JSON.stringify([...rest, s]));
  },
};

export const backend: Backend = LIVE ? live : simulated;

/** Node type to virtual node, so the 3D view follows commands sent to real hardware too. */
export function mirrorToTwin(type: NodeType, address: string, args: OscArgs) {
  const node = DEVICES.find((d) => d.node_type === type);
  if (node) getSim().send(node.name, address, args);
}
