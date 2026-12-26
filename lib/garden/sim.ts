import { EmotionReactor, HUMAN_EMOTIONS, REACTOR_STEP_MS, type ActiveState, type FlowerState, type HumanEmotion } from "./reactor";
import { EyeNode, FaceTrackNode, KaitNode, SueNode, SylvieNode, type OscArg, type VirtualNode } from "./nodes";
import type { Device } from "../types";

export type NodeId = "face_track_1" | "eye_anime_1" | "sue_1" | "F7OWER_kait" | "F7OWER_00" | "F7OWER_01";

export interface OscMessage {
  id: number;
  at: number;
  target: NodeId;
  address: string;
  args: OscArg[];
  source: "auto" | "manual";
  handled: boolean;
}

/** Names, types and port come from python_host/ui/device_registry.json. IPs are made up. */
export const DEVICES: Device[] = [
  { name: "face_track_1", label: "Sentivora Bloom", node_type: "face_track", ip: "192.168.4.10", port: 8888, source: "mdns", emotion_enabled: true },
  { name: "eye_anime_1", label: "Sentivora eyes", node_type: "eye_anime", ip: "192.168.4.11", port: 8888, source: "mdns", emotion_enabled: true },
  { name: "sue_1", label: "Luminroot Veil", node_type: "sue", ip: "192.168.4.12", port: 8888, source: "mdns", emotion_enabled: true },
  { name: "F7OWER_kait", label: "Velcryn Lure", node_type: "kait", ip: "192.168.4.13", port: 8888, source: "gateway_client", emotion_enabled: true },
  { name: "F7OWER_00", label: "Sentivora petals A · gateway", node_type: "sylvie", ip: "192.168.4.1", port: 8888, source: "gateway_self", emotion_enabled: true },
  { name: "F7OWER_01", label: "Sentivora petals B", node_type: "sylvie", ip: "192.168.4.2", port: 8888, source: "gateway_client", emotion_enabled: true },
];

const KAIT_POOLS: Record<Exclude<FlowerState, "REST">, [string, OscArg[]][]> = {
  BLOOM: [["/motion", [2]], ["/motion", [6]], ["/motor", [200]]],
  ALERT: [["/motion", [3]], ["/motion", [4]], ["/motor", [230]]],
  SOOTHE: [["/motion", [1]], ["/motion", [5]], ["/motor", [100]]],
};

const FACE_TRACK_POSES: Record<Exclude<FlowerState, "REST">, [number, number][]> = {
  BLOOM: [[70, 95], [110, 95], [70, 125], [110, 125]],
  ALERT: [[45, 150], [135, 150], [55, 165], [125, 165]],
  SOOTHE: [[90, 130], [90, 130], [90, 145], [90, 145]],
};

export interface FaceInput {
  /** 0..1, left to right as the visitor sees it (mirror view). */
  x: number;
  /** 0..1, top to bottom. */
  y: number;
}

/**
 * The digital twin: visitor input goes through the ported Emotion Reactor, which sends
 * OSC-style commands to virtual nodes. The 3D scene only reads node state.
 */
export class GardenSim {
  readonly reactor = new EmotionReactor();
  readonly nodes = {
    face_track_1: new FaceTrackNode(),
    eye_anime_1: new EyeNode(),
    sue_1: new SueNode(),
    F7OWER_kait: new KaitNode(),
    F7OWER_00: new SylvieNode([0.82, 0.48]),
    F7OWER_01: new SylvieNode([0.66, 0.9]),
  };
  readonly emotionTargets = new Set<string>(DEVICES.map((d) => d.name));
  log: OscMessage[] = [];
  now = 0;

  /** Where the visitor's face is, or null when nobody is there. */
  face: FaceInput | null = null;
  /** Expression scores as a classifier would report them. They sum to 1. */
  scores: Record<HumanEmotion, number> = GardenSim.neutralScores();
  inputSource: "pointer" | "webcam" = "pointer";

  /** Counts reactor steps, so readouts can tick with them. */
  steps = 0;
  /** The last minute of pool levels, newest last. */
  history: { at: number; scores: Record<ActiveState, number>; state: FlowerState; seen: HumanEmotion | null }[] = [];

  private heldEmotion: HumanEmotion | null = null;
  private heldUntil = 0;
  private lastPointer = -Infinity;
  private nextReactor = 0;
  private nextId = 1;
  private lastSent = new Map<string, { state: FlowerState; at: number }>();
  private listeners = new Set<(m: OscMessage) => void>();

  static neutralScores(): Record<HumanEmotion, number> {
    return { happy: 0.08, surprise: 0.05, angry: 0.05, fear: 0.04, disgust: 0.02, sad: 0.1, neutral: 0.66 };
  }

  onOsc(fn: (m: OscMessage) => void) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  pointer(x: number, y: number) {
    if (this.inputSource !== "pointer") return;
    this.face = { x, y };
    this.lastPointer = this.now;
  }

  /** The visitor pulls a face for a few seconds, then relaxes. */
  express(emotion: HumanEmotion, ms = 6000) {
    this.heldEmotion = emotion;
    this.heldUntil = this.now + ms;
    this.lastPointer = this.now;
    if (!this.face) this.face = { x: 0.5, y: 0.45 };
  }

  leave() {
    this.heldEmotion = null;
    this.face = null;
    this.lastPointer = -Infinity;
  }

  get expression() {
    return this.heldEmotion;
  }

  setWebcam(face: FaceInput | null, scores: Record<HumanEmotion, number> | null) {
    this.inputSource = "webcam";
    this.face = face;
    if (scores) this.scores = scores;
  }

  stopWebcam() {
    this.inputSource = "pointer";
    this.scores = GardenSim.neutralScores();
    this.leave();
  }

  send(target: string, address: string, args: OscArg[], source: "auto" | "manual" = "manual"): boolean {
    const node = this.nodes[target as NodeId] as VirtualNode | undefined;
    if (!node) return false;
    const handled = target === "F7OWER_kait" ? this.nodes.F7OWER_kait.handle(address, args, this.now) : node.handle(address, args);
    const msg: OscMessage = { id: this.nextId++, at: this.now, target: target as NodeId, address, args, source, handled };
    this.log = [msg, ...this.log].slice(0, 60);
    this.listeners.forEach((l) => l(msg));
    return handled;
  }

  /** Hands a node to manual control: mood commands stop reaching it, as with the dashboard's override. */
  hold(target: NodeId) {
    this.emotionTargets.delete(target);
  }

  /** Gives a node back to the mood; the next step sends it the current state again. */
  release(target: NodeId) {
    this.emotionTargets.add(target);
    this.lastSent.delete(target);
  }

  get dominant(): [HumanEmotion, number] {
    return HUMAN_EMOTIONS.map((e) => [e, this.scores[e]] as [HumanEmotion, number]).reduce((a, b) => (b[1] > a[1] ? b : a));
  }

  tick(dt: number) {
    dt = Math.min(dt, 0.1);
    this.now += dt * 1000;
    if (this.inputSource === "pointer") this.simulateVisitor(dt);

    // The pool moves in steps, as on the host: once per dashboard poll.
    if (this.now >= this.nextReactor) {
      this.nextReactor = this.now + REACTOR_STEP_MS;
      const [emotion, confidence] = this.dominant;
      this.reactor.update(this.now, this.face ? { emotion, confidence } : null);
      this.steps++;
      this.history.push({ at: this.now, scores: { ...this.reactor.scores }, state: this.reactor.current, seen: this.face ? emotion : null });
      if (this.history.length > 100) this.history.shift();
      this.dispatch();
    }
    if (this.face) {
      this.nodes.eye_anime_1.look(this.face.x * 2 - 1, this.face.y * 2 - 1);
      this.nodes.sue_1.look(this.face.x * 2 - 1, this.face.y * 2 - 1);
    }
    for (const n of Object.values(this.nodes)) n.tick(dt, this.now);
  }

  private simulateVisitor(dt: number) {
    if (this.heldEmotion && this.now > this.heldUntil) this.heldEmotion = null;
    if (!this.heldEmotion && this.face && this.now - this.lastPointer > 9000) this.face = null;
    const target = GardenSim.neutralScores();
    if (this.heldEmotion) {
      for (const e of HUMAN_EMOTIONS) target[e] = 0.03;
      target[this.heldEmotion] = 0.82;
    }
    // Classifier output wobbles; the reactor is there to absorb that.
    const k = Math.min(1, dt * 6);
    let sum = 0;
    for (const e of HUMAN_EMOTIONS) {
      const noisy = Math.max(0.005, target[e] + (Math.random() - 0.5) * 0.16);
      this.scores[e] += (noisy - this.scores[e]) * k;
      sum += this.scores[e];
    }
    for (const e of HUMAN_EMOTIONS) this.scores[e] /= sum;
  }

  private dispatch() {
    const state = this.reactor.current;
    for (const d of DEVICES) {
      if (!this.emotionTargets.has(d.name)) continue;
      const last = this.lastSent.get(d.name);
      if (last?.state === state) continue;
      if (last && this.now - last.at < this.reactor.config.commandCooldownMs) continue;
      this.lastSent.set(d.name, { state, at: this.now });
      for (const [address, args] of this.commandsFor(d.name as NodeId, state)) this.send(d.name, address, args, "auto");
    }
  }

  private commandsFor(id: NodeId, s: FlowerState): [string, OscArg[]][] {
    switch (id) {
      case "sue_1":
        return [["/state", [s.toLowerCase()]]];
      case "F7OWER_kait":
        return s === "REST" ? [["/stop", []]] : [KAIT_POOLS[s][Math.floor(Math.random() * 3)]];
      case "F7OWER_00":
      case "F7OWER_01":
        return [["/preset", [{ BLOOM: 1, ALERT: 2, SOOTHE: 4, REST: 3 }[s]]]];
      case "eye_anime_1":
        return [["/mode", [{ BLOOM: 1, ALERT: 1, SOOTHE: 0, REST: 2 }[s]]]];
      case "face_track_1":
        return s === "REST"
          ? [["/track/center", []]]
          : FACE_TRACK_POSES[s].map((p, i) => [`/flower${i + 1}`, p] as [string, OscArg[]]);
    }
  }
}

let instance: GardenSim | null = null;
export function getSim(): GardenSim {
  return (instance ??= new GardenSim());
}
