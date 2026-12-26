/**
 * Virtual ESP32 nodes. Each class accepts the same OSC addresses as the matching
 * sketch in esp32_firmware/node/ and reproduces its motion logic.
 */
export type OscArg = number | string;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const num = (a: OscArg | undefined, fallback = 0) => {
  const n = Number(a);
  return Number.isFinite(n) ? n : fallback;
};

export interface VirtualNode {
  handle(address: string, args: OscArg[]): boolean;
  tick(dt: number, now: number): void;
}

/** face_tracking.ino: four pan/tilt pairs (Sentivora Bloom). */
export class FaceTrackNode implements VirtualNode {
  static readonly LIMITS = { panMin: 20, panMax: 160, tiltMin: 50, tiltMax: 180 };
  private static readonly SMOOTH = 0.4;
  private static readonly MAX_STEP = 4;
  private static readonly PERIOD = 0.02;
  pan = [90, 90, 90, 90];
  tilt = [130, 130, 130, 130];
  targetPan = [90, 90, 90, 90];
  targetTilt = [130, 130, 130, 130];
  tracking = true;
  /** Last manual or emotion pose, in ms. Tracking yields to it briefly. */
  poseUntil = 0;
  private acc = 0;
  private now = 0;

  handle(address: string, args: OscArg[]) {
    // The first web panel sent /servo/N; the firmware only knows /flowerN.
    const m = /^\/flower([1-4])$/.exec(address);
    if (m) {
      this.setTarget(Number(m[1]) - 1, num(args[0], 90), num(args[1], 130));
      this.poseUntil = this.now + 1400;
      return true;
    }
    if (address === "/track/center") {
      for (let i = 0; i < 4; i++) this.setTarget(i, 90, 130);
      this.poseUntil = this.now + 1400;
      return true;
    }
    if (address === "/track/auto") {
      this.tracking = num(args[0]) !== 0;
      if (this.tracking) this.poseUntil = 0;
      return true;
    }
    return address === "/info/self" || address === "/info/servo";
  }

  setTarget(i: number, pan: number, tilt: number) {
    const L = FaceTrackNode.LIMITS;
    this.targetPan[i] = clamp(pan, L.panMin, L.panMax);
    this.targetTilt[i] = clamp(tilt, L.tiltMin, L.tiltMax);
  }

  get isTracking() {
    return this.tracking && this.now > this.poseUntil;
  }

  tick(dt: number, now: number) {
    this.now = now;
    this.acc = Math.min(this.acc + dt, 0.2);
    while (this.acc >= FaceTrackNode.PERIOD) {
      this.acc -= FaceTrackNode.PERIOD;
      for (let i = 0; i < 4; i++) {
        this.pan[i] = this.step(this.pan[i], this.targetPan[i]);
        this.tilt[i] = this.step(this.tilt[i], this.targetTilt[i]);
      }
    }
  }

  private step(cur: number, target: number) {
    const d = target - cur;
    const s = clamp(Math.abs(d) * FaceTrackNode.SMOOTH, 0.6, FaceTrackNode.MAX_STEP);
    return Math.abs(d) <= s ? target : cur + Math.sign(d) * s;
  }
}

/** sue_main.ino: one petal servo, 50 deg closed to 130 deg open, and an eye on a round GC9A01 (Luminroot Veil). */
export class SueNode implements VirtualNode {
  static readonly CLOSED = 50;
  static readonly OPEN = 130;
  /** The eye is redrawn every 33 ms; each frame the gaze covers 18 % of what is left. */
  static readonly EYE_FRAME = 0.033;
  static readonly EYE_SMOOTH = 0.18;
  angle = 118;
  target = 118;
  stepMs = 18;
  led: [number, number] = [0, 0];
  state = "rest";
  /** Gaze and target run from -1 to 1. `lid` is 1 when fully open. */
  eye = { x: 0, y: 0, tx: 0, ty: 0, lid: 1, open: 1, spin: 0, track: true, frames: 0 };
  private breathe: { min: number; max: number; period: number; t0: number } | null = null;
  private acc = 0;
  private eyeAcc = 0;
  private lastLook = -Infinity;
  private blinkAt = 0;
  private blinkFrom = -1;
  private now = 0;

  private static gaze(a: OscArg | undefined) {
    const v = num(a);
    return Number.isInteger(v) && Math.abs(v) > 1 ? v / 100 : v;
  }

  static fromPercent(p: number) {
    return SueNode.CLOSED + ((SueNode.OPEN - SueNode.CLOSED) * clamp(p, 0, 100)) / 100;
  }

  get openness() {
    return (this.angle - SueNode.CLOSED) / (SueNode.OPEN - SueNode.CLOSED);
  }

  handle(address: string, args: OscArg[]) {
    switch (address) {
      case "/state":
        this.applyState(String(args[0] ?? ""));
        return true;
      case "/angle":
        this.breathe = null;
        this.target = clamp(num(args[0], 90), SueNode.CLOSED, SueNode.OPEN);
        return true;
      case "/open":
        this.breathe = null;
        this.target = SueNode.fromPercent(num(args[0], 50));
        return true;
      case "/speed":
        this.stepMs = clamp(num(args[0], 18), 2, 120);
        return true;
      case "/led":
        this.led = [num(args[0]), num(args[1])];
        return true;
      case "/stop":
        this.breathe = null;
        this.target = this.angle;
        return true;
      case "/track/auto":
      case "/track/mode":
        this.eye.track = num(args[0]) !== 0;
        return true;
      case "/track/norm":
        this.look(num(args[0], 0.5) * 2 - 1, num(args[1], 0.5) * 2 - 1);
        return true;
      case "/track/center":
        this.eye.tx = this.eye.ty = 0;
        return true;
      case "/eye/look":
        // Manual gaze holds until tracking is switched back on.
        this.eye.track = false;
        // The dashboard sends whole percentages; floats are taken as they are.
        this.eye.tx = clamp(SueNode.gaze(args[0]), -1, 1);
        this.eye.ty = clamp(SueNode.gaze(args[1]), -1, 1);
        return true;
      case "/eye/open":
        this.eye.open = clamp(num(args[0], 100), 0, 100) / 100;
        return true;
      case "/info/self":
      case "/info/servo":
        return true;
    }
    return false;
  }

  /** A face position from the host, as /track/norm delivers it. */
  look(x: number, y: number) {
    if (!this.eye.track) return;
    this.eye.tx = clamp(x, -1, 1);
    this.eye.ty = clamp(y, -1, 1);
    this.lastLook = this.now;
  }

  private applyState(state: string) {
    this.state = state;
    this.breathe = null;
    // Open amounts for rest and alert follow the exhibition label: "at rest it shows a
    // bloomed state but when threatened, it seals itself shut". The archived sketch
    // uses 15 % and 47 % for these two; step speeds are the sketch's.
    switch (state) {
      case "bloom":
      case "relax":
        this.stepMs = 18;
        this.target = SueNode.fromPercent(95);
        break;
      case "alert":
      case "danger":
        this.stepMs = 8;
        this.target = SueNode.fromPercent(4);
        break;
      case "soothe":
      case "calm":
        this.stepMs = 24;
        this.breathe = { min: 45, max: 78, period: 4200, t0: this.now };
        break;
      case "breathe":
        this.stepMs = 20;
        this.breathe = { min: 30, max: 85, period: 3600, t0: this.now };
        break;
      case "rest":
      case "idle":
        this.stepMs = 28;
        this.target = SueNode.fromPercent(82);
        break;
    }
  }

  tick(dt: number, now: number) {
    this.now = now;
    if (this.breathe) {
      const { min, max, period, t0 } = this.breathe;
      const phase = 0.5 - 0.5 * Math.cos((((now - t0) % period) / period) * Math.PI * 2);
      this.target = SueNode.fromPercent(min + (max - min) * phase);
    }
    // The servo moves one degree every stepMs.
    this.acc += (dt * 1000) / this.stepMs;
    const steps = Math.floor(this.acc);
    this.acc -= steps;
    const d = this.target - this.angle;
    this.angle = Math.abs(d) <= steps ? this.target : this.angle + Math.sign(d) * steps;

    const e = this.eye;
    this.eyeAcc = Math.min(this.eyeAcc + dt, 0.2);
    while (this.eyeAcc >= SueNode.EYE_FRAME) {
      this.eyeAcc -= SueNode.EYE_FRAME;
      e.frames++;
      // With nothing to follow for 1.4 s the eye returns to the middle.
      if (e.track && now - this.lastLook > 1400) e.tx = e.ty = 0;
      e.x += (e.tx - e.x) * SueNode.EYE_SMOOTH;
      e.y += (e.ty - e.y) * SueNode.EYE_SMOOTH;
      if (this.blinkFrom < 0 && now >= this.blinkAt) this.blinkFrom = now;
      let blink = 1;
      if (this.blinkFrom >= 0) {
        const p = (now - this.blinkFrom) / 180;
        if (p >= 1) {
          this.blinkFrom = -1;
          this.blinkAt = now + 1600 + Math.random() * 3800;
        } else blink = clamp(1 - Math.sin(p * Math.PI), 0.04, 1);
      }
      e.lid = clamp(e.open * blink, 0.02, 1);
      // The pupil circles slowly, and faster as the lid comes down.
      e.spin = (e.spin + (0.65 + (1 - e.lid) * 2.8) * SueNode.EYE_FRAME) % (Math.PI * 2);
    }
  }
}

/** kait_v2_en.ino: one DC motor with six motion modes (Velcryn Lure). */
export class KaitNode implements VirtualNode {
  speed = 0;
  mode = 0;
  rotation = 0;
  velocity = 0;
  private script: { at: number; speed: number }[] = [];

  handle(address: string, args: OscArg[], now = performance.now()) {
    if (address === "/motor") {
      this.script = [];
      this.mode = 0;
      this.speed = clamp(num(args[0]), -255, 255);
      return true;
    }
    if (address === "/stop") {
      this.script = [];
      this.mode = 0;
      this.speed = 0;
      return true;
    }
    if (address === "/motion") {
      this.mode = clamp(Math.round(num(args[0], 1)), 1, 6);
      this.script = KaitNode.motion(this.mode).map(([ms, speed]) => ({ at: now + ms, speed }));
      return true;
    }
    return address === "/info/self";
  }

  private static motion(mode: number): [number, number][] {
    const out: [number, number][] = [];
    switch (mode) {
      case 1:
        for (let i = 0; i < 3; i++) out.push([i * 2000, 80], [i * 2000 + 1000, -80]);
        out.push([6000, 0]);
        break;
      case 2:
        out.push([0, 220], [2000, 0]);
        break;
      case 3:
        for (let i = 0; i < 10; i++) out.push([i * 100, 120], [i * 100 + 50, -120]);
        out.push([1000, 0]);
        break;
      case 4:
        for (let i = 0; i <= 15; i++) out.push([i * 200, Math.min(220, 50 + i * 11)]);
        out.push([3200, 0]);
        break;
      case 5:
        for (let i = 0; i < 10; i++) out.push([i * 150, 200 - i * 20]);
        out.push([1500, 0]);
        break;
      case 6:
        for (let i = 0; i < 3; i++) out.push([i * 200, 200], [i * 200 + 100, 0]);
        out.push([600, 150], [2600, 0]);
        break;
    }
    return out;
  }

  tick(dt: number, now: number) {
    while (this.script.length && this.script[0].at <= now) this.speed = this.script.shift()!.speed;
    if (!this.script.length && this.mode && this.speed === 0) this.mode = 0;
    // PWM below about 40 does not overcome gearbox friction.
    const drive = Math.abs(this.speed) < 40 ? 0 : this.speed / 255;
    this.velocity += (drive * 3.4 - this.velocity) * Math.min(1, dt * 7);
    this.rotation += this.velocity * dt;
  }
}

/**
 * sylvie_main.ino: two DC motors and two RGB LEDs. At the show each motor opened and closed
 * two Sentivora flowers, paired crosswise, through gears: forward opens, reverse closes.
 */
export class SylvieNode implements VirtualNode {
  /** Full travel at full duty. The first sketch ran a motor for three seconds to open or close a flower. */
  static readonly TRAVEL_S = 3;
  motor: [number, number] = [0, 0];
  led: [number, number, number][] = [
    [0, 0, 0],
    [0, 0, 0],
  ];
  preset = 3;
  /** How far each motor's pair of flowers stands open, 0..1. */
  open: [number, number];
  private nextTwitch = 0;
  private nextBlink = 0;
  private flip = false;
  private lit = false;

  constructor(open: [number, number] = [0.82, 0.5]) {
    this.open = open;
  }

  handle(address: string, args: OscArg[]) {
    const m = /^\/(motor|led)([12])$/.exec(address);
    if (m) {
      const i = Number(m[2]) - 1;
      this.preset = 0;
      if (m[1] === "motor") this.motor[i] = Math.sign(num(args[0])) * clamp(num(args[1], 255), 0, 255);
      else this.led[i] = [num(args[0]), num(args[1]), num(args[2])];
      return true;
    }
    if (address === "/preset") {
      this.applyPreset(num(args[0], 3));
      return true;
    }
    if (address === "/stop") {
      this.applyPreset(3);
      return true;
    }
    return ["/auto", "/info/self", "/info/clients"].includes(address);
  }

  private applyPreset(p: number) {
    this.preset = p;
    this.nextTwitch = 0;
    this.nextBlink = 0;
    if (p === 1) {
      this.led = [[255, 255, 0], [0, 0, 0]];
      this.motor = [255, -255];
    } else if (p === 4) {
      this.led = [[36, 0, 54], [24, 0, 42]];
      this.motor = [-170, 170];
    } else if (p !== 2) {
      this.led = [[0, 0, 0], [0, 0, 0]];
      this.motor = [0, 0];
    }
  }

  tick(dt: number, now: number) {
    if (this.preset === 2) {
      // Both LEDs flicker red and the motors swap direction at random, as in tickPreset2Pattern().
      if (now >= this.nextBlink) {
        this.lit = !this.lit;
        const red = this.lit ? 255 : 32;
        this.led = [[red, 0, 0], [red, 0, 0]];
        this.nextBlink = now + 140 + Math.random() * 280;
      }
      if (now >= this.nextTwitch) {
        this.flip = !this.flip;
        this.motor = this.flip ? [-255, 255] : [255, -255];
        this.nextTwitch = now + 300 + Math.random() * 1200;
      }
    }
    for (const i of [0, 1] as const) this.open[i] = clamp(this.open[i] + ((this.motor[i] / 255) * dt) / SylvieNode.TRAVEL_S, 0, 1);
  }
}

/** gc9d01_eye: 0 = autonomous gaze, 1 = follow the face, 2 = play the frame animation. */
export class EyeNode implements VirtualNode {
  mode: 0 | 1 | 2 = 2;
  x = 0;
  y = 0;
  lid = 1;
  frame = 0;
  private tx = 0;
  private ty = 0;
  private nextMove = 0;
  private nextBlink = 0;
  private blinkT = -1;

  handle(address: string, args: OscArg[]) {
    if (["/mode", "/eye/mode", "/track/mode"].includes(address)) {
      this.mode = clamp(Math.round(num(args[0])), 0, 2) as 0 | 1 | 2;
      return true;
    }
    if (address === "/track/auto") {
      this.mode = num(args[0]) ? 1 : 0;
      return true;
    }
    if (address === "/track/norm") {
      this.look(num(args[0], 0.5) * 2 - 1, num(args[1], 0.5) * 2 - 1);
      return true;
    }
    return address === "/info/self";
  }

  look(x: number, y: number) {
    if (this.mode !== 1) return;
    this.tx = clamp(x, -1, 1);
    this.ty = clamp(y, -1, 1);
  }

  tick(dt: number, now: number) {
    if (this.mode === 0 && now > this.nextMove) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.8;
      this.tx = Math.cos(a) * r;
      this.ty = Math.sin(a) * r;
      this.nextMove = now + 400 + Math.random() * 2600;
    }
    const k = Math.min(1, dt * 14);
    this.x += (this.tx - this.x) * k;
    this.y += (this.ty - this.y) * k;
    if (this.blinkT < 0 && now > this.nextBlink) this.blinkT = 0;
    if (this.blinkT >= 0) {
      this.blinkT += dt;
      // Closes in about 60 ms and opens at half that speed, as in the sketch.
      this.lid = this.blinkT < 0.06 ? 1 - this.blinkT / 0.06 : Math.min(1, (this.blinkT - 0.06) / 0.12);
      if (this.blinkT > 0.18) {
        this.blinkT = -1;
        this.lid = 1;
        this.nextBlink = now + 900 + Math.random() * 4200;
      }
    }
    // 25 frames, played forwards and backwards.
    this.frame = (this.frame + dt * 9) % 48;
  }

  get atlasIndex() {
    const f = Math.floor(this.frame);
    return f < 25 ? f : 48 - f;
  }
}
