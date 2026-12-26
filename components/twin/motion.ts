import * as THREE from "three";

/** Damped spring for anything that should have weight: heads, petals, tendrils. */
export class Spring {
  v = 0;
  constructor(
    public x: number,
    /** Oscillations per second. */
    private freq: number,
    /** 1 settles without overshoot; lower values swing. */
    private damping: number,
  ) {}

  step(target: number, dt: number) {
    // Tests step frames by hand and want the settled pose.
    if (window.__gardenManual && !window.__gardenLive) {
      this.v = 0;
      return (this.x = target);
    }
    const w = this.freq * Math.PI * 2;
    const n = Math.max(1, Math.ceil(dt * 120));
    const h = Math.min(dt, 0.1) / n;
    for (let i = 0; i < n; i++) {
      this.v += (w * w * (target - this.x) - 2 * this.damping * w * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}

/** Slow gusts, shared so that neighbouring plants move together. Roughly -1..1. */
export function breeze(t: number, x: number, z = 0) {
  const p = x * 0.55 + z * 0.4;
  const gust = 0.55 + 0.45 * Math.sin(t * 0.23 - p * 0.6);
  return gust * (Math.sin(t * 0.9 - p) * 0.6 + Math.sin(t * 1.7 - p * 1.9 + 1.3) * 0.28 + Math.sin(t * 3.1 - p * 3.1) * 0.12);
}

