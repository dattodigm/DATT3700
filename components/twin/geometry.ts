import * as THREE from "three";
import { rng } from "./textures";

interface PetalShape {
  length: number;
  width: number;
  /** Where the widest point sits, 0 base to 1 tip. */
  belly: number;
  /** Curl along the length, radians. Positive curls towards the flower axis (+Z). */
  curl: number;
  /** Extra curl in the last quarter, as on the hand-shaped tips. */
  tip?: number;
  /** Sideways cupping. */
  cup: number;
  /** Depth of the fold along the midrib. */
  fold?: number;
  ruffle?: number;
  /** 0 pointed tip, 1 round tip. */
  round?: number;
  /** Width of the claw at the base relative to the belly. */
  claw?: number;
  /** 0 gives a single sheet for foliage, to be drawn double-sided. */
  thickness?: number;
  seed?: number;
  detail?: number;
}

/** A petal rooted at the origin, growing along +Y, inner face towards +Z. Closed shell with a rounded rim. */
export function petalGeometry({ length, width, belly, curl, tip = 0, cup, fold = 0.05, ruffle = 0, round = 0, claw = 0.16, thickness = 0.006, seed = 1, detail = 1 }: PetalShape) {
  const NU = Math.max(2, Math.round(14 * detail));
  const NV = Math.max(4, Math.round(30 * detail));
  const r = rng(seed);
  const p1 = r() * 6;
  const twist = (r() - 0.5) * 0.35;
  const profile = (v: number) => {
    const x = v < belly ? (v / belly) * 0.5 : 0.5 + ((v - belly) / (1 - belly)) * 0.5;
    return Math.max(claw * (1 - v), Math.pow(Math.sin(Math.PI * x), 0.85 - round * 0.35 * v));
  };
  let y = 0;
  let z = 0;
  const steps: [number, number, number][] = [];
  for (let j = 0; j <= NV; j++) {
    const v = j / NV;
    const a = curl * (v - 0.25) + tip * Math.pow(Math.max(0, (v - 0.68) / 0.32), 2);
    steps.push([y, z, a]);
    y += (Math.cos(a) * length) / NV;
    z += (Math.sin(a) * length) / NV;
  }
  const mid: THREE.Vector3[] = [];
  const uv: number[] = [];
  for (let j = 0; j <= NV; j++) {
    const v = j / NV;
    const [cy, cz, a] = steps[j];
    const w = (profile(v) * width) / 2;
    for (let i = 0; i <= NU; i++) {
      // Denser towards the rim, where the shape turns.
      const u = Math.sin(((i / NU) * 2 - 1) * Math.PI * 0.5);
      const edge = u * u;
      const wave = Math.sin(v * 11 + p1 + u * 1.7) * 0.6 + Math.sin(v * 23 + p1 * 2 - u) * 0.25;
      const d = cup * edge * w + ruffle * edge * wave * w * 0.35 + twist * u * w * v - fold * width * Math.exp(-u * u * 26) * (1 - v * 0.8);
      mid.push(new THREE.Vector3(u * w, cy - Math.sin(a) * d, cz + Math.cos(a) * d));
      uv.push((u + 1) / 2, v);
    }
  }
  const row = NU + 1;
  const sheet: number[] = [];
  for (let j = 0; j < NV; j++)
    for (let i = 0; i < NU; i++) {
      const a = j * row + i;
      sheet.push(a, a + 1, a + row, a + row, a + 1, a + row + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(mid.flatMap((p) => [p.x, p.y, p.z]), 3));
  g.setIndex(sheet);
  g.computeVertexNormals();
  if (thickness === 0) {
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    return g;
  }
  const n = g.getAttribute("normal");
  const count = mid.length;
  const pos: number[] = [];
  const nor: number[] = [];
  for (const side of [1, -1])
    for (let k = 0; k < count; k++) {
      const u = uv[k * 2] * 2 - 1;
      const v = uv[k * 2 + 1];
      // Thins out to the rim so the edge reads as rounded resin.
      const t = side * thickness * 0.5 * Math.sqrt(Math.max(0.06, 1 - Math.pow(Math.abs(u), 6))) * (v > 0.97 ? 0.4 : 1);
      pos.push(mid[k].x + n.getX(k) * t, mid[k].y + n.getY(k) * t, mid[k].z + n.getZ(k) * t);
      nor.push(n.getX(k) * side, n.getY(k) * side, n.getZ(k) * side);
    }
  const idx = [...sheet];
  for (let i = 0; i < sheet.length; i += 3) idx.push(sheet[i] + count, sheet[i + 2] + count, sheet[i + 1] + count);
  const rim: number[] = [];
  for (let j = 0; j <= NV; j++) rim.push(j * row + NU);
  for (let i = NU - 1; i >= 0; i--) rim.push(NV * row + i);
  for (let j = NV - 1; j >= 0; j--) rim.push(j * row);
  for (let k = 0; k < rim.length - 1; k++) idx.push(rim[k], rim[k] + count, rim[k + 1], rim[k + 1], rim[k] + count, rim[k + 1] + count);
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute("uv", new THREE.Float32BufferAttribute([...uv, ...uv], 2));
  out.setIndex(idx);
  g.dispose();
  return out;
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
