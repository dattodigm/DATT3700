/**
 * Browser port of python_host/vision/emotion_reactor.py (EmotionReactor).
 * Same constants, same order of operations; only OSC dispatch is abstracted.
 */
export type FlowerState = "BLOOM" | "ALERT" | "SOOTHE" | "REST";
type ActiveState = Exclude<FlowerState, "REST">;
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

export const REACTOR_DEFAULTS = {
  enterTh: 1.8,
  exitTh: 1.0,
  decay: 0.88,
  noFaceTimeoutMs: 2500,
  commandCooldownMs: 1200,
  burstEnterMult: 0.72,
  burstConfidence: 0.5,
  shockScale: 2.2,
  shockThreshold: 0.35,
  gain: { BLOOM: 1.25, ALERT: 1.35, SOOTHE: 0.75 } as Record<ActiveState, number>,
  holdMs: { BLOOM: 600, ALERT: 375, SOOTHE: 1725, REST: 900 } as Record<FlowerState, number>,
};

const ACTIVE: ActiveState[] = ["BLOOM", "ALERT", "SOOTHE"];

export class EmotionReactor {
  readonly config = REACTOR_DEFAULTS;
  current: FlowerState = "REST";
  scores: Record<ActiveState, number> = { BLOOM: 0, ALERT: 0, SOOTHE: 0 };
  sourceEmotion: HumanEmotion | null = null;
  sourceConfidence = 0;
  private pending: FlowerState | null = null;
  private pendingSince = 0;
  private lastFace = -Infinity;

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
