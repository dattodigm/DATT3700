import * as THREE from "three";
import { rng } from "./textures";

interface PetalShape {
  length: number;
  width: number;
  /** Where the widest point sits, 0 base to 1 tip. */
  belly: number;
  /** Curl along the length, radians. Positive curls towards the flower axis (+Z). */
  curl: number;
  /** Sideways cupping. */
  cup: number;
  ruffle?: number;
  /** 0 pointed tip, 1 round tip. */
  round?: number;
  seed?: number;
}

/** A petal rooted at the origin, growing along +Y, inner face towards +Z. */
export function petalGeometry({ length, width, belly, curl, cup, ruffle = 0, round = 0, seed = 1 }: PetalShape) {
  const NU = 10;
  const NV = 20;
  const r = rng(seed);
  const p1 = r() * 6;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const profile = (v: number) => {
    const x = v < belly ? (v / belly) * 0.5 : 0.5 + ((v - belly) / (1 - belly)) * 0.5;
    return Math.max(0.16 * (1 - v), Math.pow(Math.sin(Math.PI * x), 0.85 - round * 0.35 * v));
  };
  let y = 0;
  let z = 0;
  const steps: [number, number, number][] = [];
  for (let j = 0; j <= NV; j++) {
    const v = j / NV;
    const a = curl * (v - 0.25);
    steps.push([y, z, a]);
    y += (Math.cos(a) * length) / NV;
    z += (Math.sin(a) * length) / NV;
  }
  for (let j = 0; j <= NV; j++) {
    const v = j / NV;
    const [cy, cz, a] = steps[j];
    const w = (profile(v) * width) / 2;
    for (let i = 0; i <= NU; i++) {
      const u = (i / NU) * 2 - 1;
      const edge = u * u;
      const lift = cup * edge * w + ruffle * edge * Math.sin(v * 13 + p1 + u * 2) * w * 0.35;
      const crease = -0.05 * width * Math.exp(-u * u * 30) * (1 - v);
      const d = lift + crease;
      pos.push(u * w, cy - Math.sin(a) * d, cz + Math.cos(a) * d);
      uv.push((u + 1) / 2, v);
    }
  }
  for (let j = 0; j < NV; j++)
    for (let i = 0; i < NU; i++) {
      const a = j * (NU + 1) + i;
      const b = a + NU + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Tapered tube with a per-length radius, flatness and colour. */
export function ribbonTube(
  pts: THREE.Vector3[],
  radius: (t: number) => [number, number],
  color: (t: number) => THREE.Color,
  segs = 26,
  sides = 8,
) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const frames = curve.computeFrenetFrames(segs);
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const p = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, p);
    const [ra, rb] = radius(t);
    const c = color(t);
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const n = frames.normals[i];
      const b = frames.binormals[i];
      pos.push(
        p.x + n.x * Math.cos(a) * ra + b.x * Math.sin(a) * rb,
        p.y + n.y * Math.cos(a) * ra + b.y * Math.sin(a) * rb,
        p.z + n.z * Math.cos(a) * ra + b.z * Math.sin(a) * rb,
      );
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < segs; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j;
      const b = i * sides + ((j + 1) % sides);
      idx.push(a, b, a + sides, b, b + sides, a + sides);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A clump of moss: three crossed cards with up-facing normals for soft light. */
export function mossClump() {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI;
    const cx = Math.cos(a) * 0.5;
    const cz = Math.sin(a) * 0.5;
    const b = pos.length / 3;
    pos.push(-cx, -0.32, -cz, cx, -0.32, cz, -cx, 0.68, -cz, cx, 0.68, cz);
    nor.push(-cx, 0.6, -cz, cx, 0.6, cz, -cx, 1, -cz, cx, 1, cz);
    uv.push(0, 0, 1, 0, 0, 1, 1, 1);
    idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }
  // A lying card fills the clump when seen from above.
  const b = pos.length / 3;
  pos.push(-0.5, 0.3, 0.5, 0.5, 0.3, 0.5, -0.5, 0.3, -0.5, 0.5, 0.3, -0.5);
  for (let i = 0; i < 4; i++) nor.push(0, 1, 0);
  uv.push(0, 0, 1, 0, 0, 1, 1, 1);
  idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Five-petal filler blossom, one unit wide, facing +Y. */
export function tinyBlossom() {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    const at = (rad: number, off: number, y: number) => pos.push(Math.cos(a + off) * rad, y, Math.sin(a + off) * rad);
    const b = pos.length / 3;
    pos.push(0, 0, 0);
    at(0.62, -0.5, 0.16);
    at(1, -0.24, 0.42);
    at(1, 0.24, 0.42);
    at(0.62, 0.5, 0.16);
    idx.push(b, b + 2, b + 1, b, b + 3, b + 2, b, b + 4, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
