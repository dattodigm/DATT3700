/**
 * Browser port of python_host/vision/emotion_reactor.py (EmotionReactor).
 * Same constants, same order of operations; only OSC dispatch is abstracted.
 */
export type FlowerState = "BLOOM" | "ALERT" | "SOOTHE" | "REST";
export type ActiveState = Exclude<FlowerState, "REST">;
export type HumanEmotion = "happy" | "surprise" | "angry" | "fear" | "disgust" | "sad" | "neutral";

export const HUMAN_EMOTIONS: HumanEmotion[] = ["happy", "surprise", "angry", "fear", "disgust", "sad", "neutral"];

export const HUMAN_TO_FLOWER: Record<HumanEmotion, ActiveState> = {
  happy: "BLOOM",
  surprise: "BLOOM",
  angry: "ALERT",
  fear: "ALERT",
  disgust: "ALERT",
  sad: "SOOTHE",
  neutral: "SOOTHE",
};

export interface ReactorConfig {
  enterTh: number;
  exitTh: number;
  decay: number;
  noFaceTimeoutMs: number;
  commandCooldownMs: number;
  burstEnterMult: number;
  burstConfidence: number;
  shockScale: number;
  shockThreshold: number;
  gain: Record<ActiveState, number>;
  holdMs: Record<FlowerState, number>;
}

export const REACTOR_DEFAULTS: ReactorConfig = {
  enterTh: 1.8,
  exitTh: 1.0,
  decay: 0.88,
  noFaceTimeoutMs: 2500,
  commandCooldownMs: 1200,
  burstEnterMult: 0.72,
  burstConfidence: 0.5,
  shockScale: 2.2,
  shockThreshold: 0.35,
  gain: { BLOOM: 1.25, ALERT: 1.35, SOOTHE: 0.75 },
  holdMs: { BLOOM: 600, ALERT: 375, SOOTHE: 1725, REST: 900 },
};

/**
 * The host has no clock of its own for the reactor: it takes one step each time the
 * dashboard asks for /api/faces, which the page does every 600 ms.
 */
export const REACTOR_STEP_MS = 600;

/** The three buttons above the tuning sliders on the dashboard (SHOWCASE_MODES in index.html). */
export const PERSONALITIES = {
  safe: { enterTh: 2.0, exitTh: 1.2, decay: 0.92, shockScale: 1.2, commandCooldownMs: 1400, gain: { BLOOM: 1.0, ALERT: 1.05, SOOTHE: 0.85 }, hold: { BLOOM: 700, ALERT: 520, SOOTHE: 2400 } },
  balanced: { enterTh: 1.8, exitTh: 1.0, decay: 0.88, shockScale: 2.2, commandCooldownMs: 1200, gain: { BLOOM: 1.25, ALERT: 1.35, SOOTHE: 0.75 }, hold: { BLOOM: 600, ALERT: 360, SOOTHE: 1800 } },
  dramatic: { enterTh: 1.45, exitTh: 0.85, decay: 0.83, shockScale: 4.0, commandCooldownMs: 800, gain: { BLOOM: 1.65, ALERT: 1.9, SOOTHE: 0.58 }, hold: { BLOOM: 140, ALERT: 80, SOOTHE: 2600 } },
} satisfies Record<string, Pick<ReactorConfig, "enterTh" | "exitTh" | "decay" | "shockScale" | "commandCooldownMs" | "gain"> & { hold: Record<ActiveState, number> }>;
export type Personality = keyof typeof PERSONALITIES;

export function personalityConfig(id: Personality): ReactorConfig {
  const p = PERSONALITIES[id];
  return { ...REACTOR_DEFAULTS, enterTh: p.enterTh, exitTh: p.exitTh, decay: p.decay, shockScale: p.shockScale, commandCooldownMs: p.commandCooldownMs, gain: { ...p.gain }, holdMs: { ...REACTOR_DEFAULTS.holdMs, ...p.hold } };
}

const ACTIVE: ActiveState[] = ["BLOOM", "ALERT", "SOOTHE"];

export class EmotionReactor {
  config: ReactorConfig;
  current: FlowerState = "REST";
  scores: Record<ActiveState, number> = { BLOOM: 0, ALERT: 0, SOOTHE: 0 };
  sourceEmotion: HumanEmotion | null = null;
  sourceConfidence = 0;
  private pending: FlowerState | null = null;
  private pendingSince = 0;
  private lastFace = -Infinity;

  constructor(config: ReactorConfig = REACTOR_DEFAULTS) {
    this.config = { ...config, gain: { ...config.gain }, holdMs: { ...config.holdMs } };
  }

  /** As update_config() on the host: the exit line can never sit above the enter line. */
  configure(patch: Partial<ReactorConfig>) {
    Object.assign(this.config, patch, { gain: { ...this.config.gain, ...patch.gain }, holdMs: { ...this.config.holdMs, ...patch.holdMs } });
    this.config.exitTh = Math.min(this.config.exitTh, this.config.enterTh);
  }

  update(now: number, face: { emotion: HumanEmotion; confidence: number } | null): FlowerState {
    const c = this.config;
    for (const k of ACTIVE) this.scores[k] *= c.decay;

    if (face) {
      this.lastFace = now;
      const flower = HUMAN_TO_FLOWER[face.emotion];
      this.scores[flower] += this.increment(flower, face.confidence);
      if (flower !== "SOOTHE" && face.confidence >= 0.35) this.scores.SOOTHE *= 0.88;
      this.sourceEmotion = face.emotion;
      this.sourceConfidence = face.confidence;
    }
    this.transition(this.decide(now, !!face), now);
    return this.current;
  }

  stability(now: number, hasFace: boolean): number {
    if (this.current === "REST") {
      if (hasFace) return 0;
      return Math.min(100, ((now - this.lastFace) / this.config.noFaceTimeoutMs) * 100);
    }
    return Math.min(100, (this.scores[this.current] / this.config.enterTh) * 100);
  }

  private increment(flower: ActiveState, confidence: number) {
    const c = this.config;
    const conf = Math.min(1, Math.max(0, confidence));
    let add = Math.max(0.03, conf) * c.gain[flower];
    if (flower !== "SOOTHE") add *= 1 + c.shockScale * Math.max(0, conf - c.shockThreshold);
    return add;
  }

  private decide(now: number, hasFace: boolean): FlowerState {
    const c = this.config;
    if (!hasFace && now - this.lastFace >= c.noFaceTimeoutMs) return "REST";
    const best = ACTIVE.reduce((a, b) => (this.scores[b] > this.scores[a] ? b : a));
    const bestScore = this.scores[best];
    const burst = c.enterTh * c.burstEnterMult;
    if (best !== "SOOTHE" && bestScore >= burst) return best;
    if (this.current === "REST") return bestScore >= c.enterTh ? best : "REST";
    if (this.scores[this.current] >= c.exitTh) return this.current;
    if (bestScore >= c.enterTh) return best;
    return hasFace ? "SOOTHE" : "REST";
  }

  private transition(desired: FlowerState, now: number) {
    if (desired === this.current) {
      this.pending = null;
      return;
    }
    if (this.pending !== desired) {
      this.pending = desired;
      this.pendingSince = now;
      return;
    }
    const burst = (desired === "BLOOM" || desired === "ALERT") && this.sourceConfidence >= this.config.burstConfidence;
    if (now - this.pendingSince < (burst ? 0 : this.config.holdMs[desired])) return;
    this.current = desired;
    this.pending = null;
  }
}

export interface Sample {
  /** Seconds since the start of the run. */
  t: number;
  scores: Record<ActiveState, number>;
  state: FlowerState;
}
export interface Span {
  state: FlowerState;
  from: number;
  to: number;
}

/**
 * Runs a scripted visitor through a fresh reactor, one step every 600 ms, and returns
 * every step. `script` lists what the camera sees until each time, in seconds.
 */
export function simulate(config: ReactorConfig, script: { until: number; face: { emotion: HumanEmotion; confidence: number } | null }[]) {
  const reactor = new EmotionReactor(config);
  const samples: Sample[] = [];
  const spans: Span[] = [];
  const end = script[script.length - 1].until;
  const steps = Math.round((end * 1000) / REACTOR_STEP_MS);
  let k = 0;
  for (let i = 1; i <= steps; i++) {
    const t = (i * REACTOR_STEP_MS) / 1000;
    // A step at exactly `until` still belongs to that part of the script.
    while (k < script.length - 1 && t > script[k].until + 1e-9) k++;
    const state = reactor.update(i * REACTOR_STEP_MS, script[k].face);
    samples.push({ t, scores: { ...reactor.scores }, state });
    // A state starts at the step that switched to it.
    const last = spans[spans.length - 1];
    if (!last) spans.push({ state, from: 0, to: t });
    else if (last.state === state) last.to = t;
    else {
      last.to = t;
      spans.push({ state, from: t, to: t });
    }
  }
  return { samples, spans };
}
