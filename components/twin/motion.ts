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

const SEGS = 16;
const SIDES = 10;

/** A stem that is re-bent every frame from its root to wherever the flower head is. */
export class Stem {
  readonly geometry = new THREE.BufferGeometry();
  private pos = new Float32Array((SEGS + 1) * SIDES * 3);
  private nor = new Float32Array((SEGS + 1) * SIDES * 3);
  private p = new THREE.Vector3();
  private t = new THREE.Vector3();
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();

  constructor(
    private r0: number,
    private r1: number,
  ) {
    const idx: number[] = [];
    for (let i = 0; i < SEGS; i++)
      for (let j = 0; j < SIDES; j++) {
        const a = i * SIDES + j;
        const b = i * SIDES + ((j + 1) % SIDES);
        idx.push(a, a + SIDES, b, b, a + SIDES, b + SIDES);
      }
    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute("normal", new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setIndex(idx);
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);
  }

  at(k: number, from: THREE.Vector3, bend: THREE.Vector3, to: THREE.Vector3, out: THREE.Vector3) {
    const u = 1 - k;
    return out.set(0, 0, 0).addScaledVector(from, u * u).addScaledVector(bend, 2 * u * k).addScaledVector(to, k * k);
  }

  update(from: THREE.Vector3, bend: THREE.Vector3, to: THREE.Vector3) {
    let o = 0;
    for (let i = 0; i <= SEGS; i++) {
      const k = i / SEGS;
      this.at(k, from, bend, to, this.p);
      this.t.copy(bend).sub(from).multiplyScalar(1 - k).addScaledVector(this.a.copy(to).sub(bend), k).normalize();
      this.a.set(0, 0, 1).cross(this.t).normalize();
      this.b.copy(this.t).cross(this.a);
      const r = this.r0 + (this.r1 - this.r0) * k;
      for (let j = 0; j < SIDES; j++) {
        const q = (j / SIDES) * Math.PI * 2;
        const c = Math.cos(q);
        const s = Math.sin(q);
        const nx = this.a.x * c + this.b.x * s;
        const ny = this.a.y * c + this.b.y * s;
        const nz = this.a.z * c + this.b.z * s;
        this.nor[o] = nx;
        this.nor[o + 1] = ny;
        this.nor[o + 2] = nz;
        this.pos[o] = this.p.x + nx * r;
        this.pos[o + 1] = this.p.y + ny * r;
        this.pos[o + 2] = this.p.z + nz * r;
        o += 3;
      }
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.normal.needsUpdate = true;
  }
}
