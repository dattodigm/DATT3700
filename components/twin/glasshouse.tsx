"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { reached } from "./view";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { getSim } from "@/lib/garden/sim";
import { petalGeometry } from "./geometry";
import { BRASS, foliage, wind } from "./materials";
import { leafTexture, rng, tileTexture, vistaTexture } from "./textures";

const WALL_Z = -5.2;
const BAY = 5.6;
const BAYS = [-2, -1, 0, 1, 2];
const SPRING = 3.7;
const R = BAY / 2 - 0.22;

/** The daylight follows the garden's mood. Values multiply the painted view. */
const DAY: Record<string, string> = { BLOOM: "#fff2d2", ALERT: "#ffbca4", SOOTHE: "#e6f4d8", REST: "#d6e2ea" };

function Vista() {
  const mat = useMemo(() => {
    const vista = vistaTexture();
    vista.wrapS = THREE.MirroredRepeatWrapping;
    vista.repeat.x = 2;
    vista.offset.x = -0.5;
    return new THREE.MeshBasicMaterial({ map: vista, fog: false, toneMapped: false });
  }, []);
  const target = useMemo(() => new THREE.Color(), []);
  useFrame((_, dt) => void mat.color.lerp(target.set(DAY[getSim().reactor.current]), Math.min(1, dt * 1.4)));
  return (
    <mesh position={[0, 5.2, -17]} material={mat}>
      <planeGeometry args={[88, 22]} />
    </mesh>
  );
}

function Turbines() {
  const rotors = useRef<(THREE.Group | null)[]>([]);
  const blade = useMemo(() => petalGeometry({ length: 1, width: 0.12, belly: 0.25, curl: 0, cup: 0, fold: 0, claw: 0.3, thickness: 0.02, detail: 0.4 }), []);
  useFrame(({ clock }) => rotors.current.forEach((g, i) => g && (g.rotation.z = -clock.elapsedTime * (0.5 + i * 0.09) - i)));
  const at: [number, number, number, number][] = [
    [-10.4, 6.6, -16.4, 1.25],
    [-7.6, 5.5, -16.6, 0.85],
    [9.6, 6.2, -16.4, 1.1],
  ];
  return (
    <>
      {at.map(([x, y, z, s], i) => (
        <group key={i} position={[x, y, z]} scale={s}>
          <mesh position={[0, -4, 0]}>
            <cylinderGeometry args={[0.025, 0.07, 8, 8]} />
            <meshBasicMaterial color="#f7f1df" fog={false} />
          </mesh>
          <group ref={(el) => void (rotors.current[i] = el)} position={[0, 0, 0.1]}>
            {[0, 1, 2].map((k) => (
              <mesh key={k} geometry={blade} rotation={[0, 0, (k / 3) * Math.PI * 2]}>
                <meshBasicMaterial color="#fffaf0" fog={false} />
              </mesh>
            ))}
          </group>
        </group>
      ))}
    </>
  );
}

const tube = (pts: THREE.Vector3[], r: number, segs = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs, r, 7);
const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n = 24) =>
  Array.from({ length: n + 1 }, (_, i) => V(cx + Math.cos(a0 + ((a1 - a0) * i) / n) * r, cy + Math.sin(a0 + ((a1 - a0) * i) / n) * r));

const GLASS = ["#e8922a", "#f2bd4a", "#3f9a8c", "#8fbb55", "#d9643c", "#f2bd4a", "#2f8198", "#8fbb55"];

/** Brass ribs, a sunburst fanlight in each arch and a band of solar cells below it. */
function Frame() {
  const { brass, glass, cells } = useMemo(() => {
    const brass: THREE.BufferGeometry[] = [];
    const glass: THREE.BufferGeometry[] = [];
    const cells: THREE.BufferGeometry[] = [];
    const tint = (g: THREE.BufferGeometry, col: string) => {
      const c = new THREE.Color(col);
      const n = g.getAttribute("position").count;
      g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
      return g;
    };
    for (const b of BAYS) {
      const x = b * BAY;
      brass.push(tube(arc(x, SPRING, R, 0, Math.PI, 28), 0.07, 40));
      brass.push(tube(arc(x, SPRING, R * 0.36, 0, Math.PI, 14), 0.035, 24));
      brass.push(tube([V(x - R, SPRING), V(x + R, SPRING)], 0.05, 2), tube([V(x - R, SPRING - 0.5), V(x + R, SPRING - 0.5)], 0.03, 2));
      for (const k of [-0.36, 0.36]) brass.push(tube([V(x + k * R, 0), V(x + k * R, SPRING)], 0.026, 2));
      // Whiplash curves springing from the posts.
      for (const s of [-1, 1])
        brass.push(
          tube([V(x + s * R, 1.1), V(x + s * R * 0.93, 2.1), V(x + s * R * 0.66, 2.75), V(x + s * R * 0.47, 2.62), V(x + s * R * 0.5, 2.38), V(x + s * R * 0.6, 2.44)], 0.024, 40),
          tube([V(x + s * R, 1.9), V(x + s * R * 0.94, 2.7), V(x + s * R * 0.78, 3.12), V(x + s * R * 0.68, 3.0)], 0.019, 28),
        );
      const n = 8;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI;
        if (i > 0 && i < n) brass.push(tube([V(x + Math.cos(a) * R * 0.36, SPRING + Math.sin(a) * R * 0.36), V(x + Math.cos(a) * R, SPRING + Math.sin(a) * R)], 0.024, 2));
        if (i < n) {
          const ring = new THREE.RingGeometry(R * 0.36, R, 8, 1, a, Math.PI / n);
          ring.translate(x, SPRING, -0.02);
          glass.push(tint(ring, GLASS[(i + b + 8) % 8]));
        }
      }
      const core = new THREE.CircleGeometry(R * 0.36, 20, 0, Math.PI);
      core.translate(x, SPRING, -0.02);
      glass.push(tint(core, "#ffd977"));
      for (let i = 0; i < 10; i++) {
        const w = (R * 2) / 10;
        const cell = new THREE.PlaneGeometry(w - 0.035, 0.44);
        cell.translate(x - R + w * (i + 0.5), SPRING - 0.25, 0);
        cells.push(cell);
      }
      const post = new THREE.CylinderGeometry(0.1, 0.13, SPRING + 0.4, 12);
      post.translate(x + BAY / 2, (SPRING + 0.4) / 2, 0);
      const cap = new THREE.SphereGeometry(0.19, 16, 10);
      cap.scale(1, 0.6, 1);
      cap.translate(x + BAY / 2, SPRING + 0.4, 0);
      brass.push(post, cap);
    }
    const strip = (g: THREE.BufferGeometry) => {
      const out = g.index ? g.toNonIndexed() : g;
      out.deleteAttribute("uv");
      return out;
    };
    return { brass: mergeGeometries(brass.map(strip))!, glass: mergeGeometries(glass.map(strip))!, cells: mergeGeometries(cells.map(strip))! };
  }, []);
  return (
    <group position={[0, 0, WALL_Z]}>
      <mesh geometry={brass}>
        <meshStandardMaterial {...BRASS} />
      </mesh>
      <mesh geometry={glass}>
        <meshBasicMaterial vertexColors transparent opacity={0.7} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh geometry={cells}>
        <meshPhysicalMaterial color="#17406b" roughness={0.18} metalness={0.3} clearcoat={1} emissive="#0d2c55" emissiveIntensity={0.5} />
      </mesh>
    </group>
  );
}

interface Leaf {
  p: THREE.Vector3;
  q: THREE.Quaternion;
  s: THREE.Vector3;
  c: THREE.Color;
}

function Leaves({ leaves, geometry, reach, shadow }: { leaves: Leaf[]; geometry: THREE.BufferGeometry; reach: number; shadow?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const mat = useMemo(() => foliage(new THREE.MeshStandardMaterial({ map: leafTexture(), roughness: 0.5, side: THREE.DoubleSide }), reach, 0.55), [reach]);
  useEffect(() => {
    const im = ref.current!;
    const m = new THREE.Matrix4();
    leaves.forEach((l, i) => {
      im.setMatrixAt(i, m.compose(l.p, l.q, l.s));
      im.setColorAt(i, l.c);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
  }, [leaves]);
  return <instancedMesh ref={ref} args={[geometry, mat, leaves.length]} castShadow={shadow} receiveShadow />;
}

/** An arching frond, one unit long, with paired leaflets that shorten towards the tip. */
function fernFrond() {
  const parts: THREE.BufferGeometry[] = [];
  const bend = (k: number) => new THREE.Vector3(0, k * (1 - k * 0.22), 0.46 * k * k);
  const n = 17;
  for (let i = 1; i <= n; i++) {
    const k = i / (n + 1);
    const len = 0.21 * Math.sin(Math.pow(k, 0.62) * Math.PI) + 0.018;
    const at = bend(k);
    for (const s of [-1, 1]) {
      const g = petalGeometry({ length: len, width: 0.044, belly: 0.3, curl: 0.7, cup: 0, claw: 0.5, thickness: 0, detail: 0.1 });
      g.rotateZ(s * -(1.25 - k * 0.5));
      g.rotateX(0.8 * k);
      g.translate(at.x, at.y, at.z);
      parts.push(g);
    }
  }
  const rib = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 0.96].map(bend)), 10, 0.006, 4);
  parts.push(rib);
  return mergeGeometries(parts)!;
}

/** Broad-leaved plants along the glass and vines trailing from the arches. */
function Planting({ density }: { density: number }) {
  const { broad, vine, fern, broadGeo, vineGeo, fernGeo } = useMemo(() => {
    const r = rng(88);
    const broad: Leaf[] = [];
    const vine: Leaf[] = [];
    const fern: Leaf[] = [];
    const e = new THREE.Euler();
    const leaf = (into: Leaf[], p: THREE.Vector3, yaw: number, lean: number, s: number, hue: number, light: number, wide = 1) =>
      into.push({
        p,
        q: new THREE.Quaternion().setFromEuler(e.set(lean, yaw, 0, "YXZ")),
        s: new THREE.Vector3(s * wide, s, s),
        c: new THREE.Color().setHSL(hue, 0.5, light),
      });
    const clumps: [number, number, number, number][] = [
      // x, z, height, leaves
      [-6.8, -4.2, 2.3, 22], [-4.9, -4.5, 1.5, 16], [-3.0, -4.3, 1.8, 18], [-1.1, -4.6, 1.2, 14], [2.7, -4.4, 1.9, 18], [4.4, -4.1, 2.5, 22], [6.6, -4.2, 2.1, 20],
      [-3.9, -1.7, 1.1, 14], [4.0, -1.6, 1.5, 18], [-9.4, -3.8, 2.6, 18], [9.2, -3.6, 2.7, 18],
    ];
    for (const [x, z, h, n] of clumps) {
      const hue = 0.23 + r() * 0.09;
      for (let i = 0; i < Math.round(n * (0.5 + density / 2)); i++) {
        const k = i / n;
        leaf(broad, new THREE.Vector3(x + (r() - 0.5) * 0.3, 0.02, z + (r() - 0.5) * 0.3), i * 2.4 + r() * 0.7, 0.08 + k * 1.05 + r() * 0.15, h * (0.55 + r() * 0.6), hue + r() * 0.03, 0.13 + r() * 0.15, 0.7 + r() * 0.5);
      }
    }
    const ferns: [number, number, number, number][] = [
      [-5.8, -3.4, 0.05, 1.5], [-3.6, -3.1, 0.05, 1.25], [-2.7, -1.0, 0.05, 0.95], [2.9, -2.6, 0.05, 1.3], [3.5, -0.4, 0.05, 1.0], [5.4, -3.0, 0.05, 1.6], [-7.8, -2.6, 0.05, 1.6], [7.8, -2.4, 0.05, 1.6],
      // Tucked into the back edges of the crates
      [-0.28, -0.72, 2.6, 0.62], [1.02, -0.78, 2.6, 0.66], [-1.82, 0.12, 1.52, 0.52], [2.25, 0.2, 0.7, 0.46],
    ];
    for (const [x, z, y, s] of ferns) {
      const hue = 0.22 + r() * 0.06;
      for (let i = 0; i < 15; i++)
        leaf(fern, new THREE.Vector3(x + (r() - 0.5) * 0.08, y, z + (r() - 0.5) * 0.08), i * 2.4 + r() * 0.4, 0.2 + (i / 15) * 0.95, s * (0.7 + r() * 0.45), hue, 0.2 + r() * 0.12);
    }
    const strand = (x0: number, y0: number, len: number, z: number) => {
      const sway = r() * 6;
      const n = Math.round(len * 13 * (0.6 + density * 0.4));
      for (let i = 0; i < n; i++) {
        const k = (i / n) * len;
        const p = new THREE.Vector3(x0 + Math.sin(k * 2.1 + sway) * 0.09, y0 - k, z + Math.cos(k * 1.7 + sway) * 0.07);
        leaf(vine, p, r() * 6.28, 1.7 + r() * 0.9, 0.13 + r() * 0.13 * (1 - (k / len) * 0.4), 0.21 + r() * 0.07, 0.2 + r() * 0.16);
      }
    };
    for (const b of BAYS) {
      // Along the crown of each arch, thinning towards the middle.
      for (let i = 0; i < 60 * density; i++) {
        const side = r() > 0.5 ? 1 : -1;
        const a = Math.PI / 2 + side * (Math.PI / 2) * (1 - r() * r() * 0.9);
        leaf(vine, new THREE.Vector3(b * BAY + Math.cos(a) * (R + 0.06), SPRING + Math.sin(a) * (R + 0.06), WALL_Z + 0.08 + r() * 0.12), r() * 6.28, r() * 2.6, 0.15 + r() * 0.14, 0.22 + r() * 0.06, 0.19 + r() * 0.15);
      }
      for (const [dx, len] of [[-2.72, 1.9], [-2.45, 1.1], [2.5, 1.5], [2.85, 2.3]]) strand(b * BAY + dx + (r() - 0.5) * 0.2, SPRING + 0.5, len * (0.7 + r() * 0.6), WALL_Z + 0.2);
    }
    return {
      broad,
      vine,
      fern,
      fernGeo: fernFrond(),
      broadGeo: petalGeometry({ length: 1, width: 0.25, belly: 0.6, curl: 1.35, tip: 0.7, cup: -0.35, fold: -0.1, ruffle: 0.5, claw: 0.09, thickness: 0, detail: 0.45 }),
      vineGeo: petalGeometry({ length: 1, width: 0.72, belly: 0.34, curl: 0.7, cup: -0.25, fold: -0.06, claw: 0.05, thickness: 0, detail: 0.2 }),
    };
  }, [density]);
  // The crate ferns arrive with the moss.
  const tucked = useRef<THREE.Group>(null);
  useFrame(() => void (tucked.current!.visible = reached(7) > 0.5));
  return (
    <>
      <Leaves leaves={broad} geometry={broadGeo} reach={0.07} shadow />
      <Leaves leaves={fern.filter((l) => l.p.y < 0.1)} geometry={fernGeo} reach={0.1} shadow={density === 1} />
      <group ref={tucked}>
        <Leaves leaves={fern.filter((l) => l.p.y >= 0.1)} geometry={fernGeo} reach={0.1} shadow={density === 1} />
      </group>
      <Leaves leaves={vine} geometry={vineGeo} reach={0.22} />
    </>
  );
}

function Floor() {
  const { tiles, pool } = useMemo(() => {
    const tiles = tileTexture();
    tiles.repeat.set(26, 26);
    // Coloured light the fanlight throws across the floor.
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const g = c.getContext("2d")!;
    g.filter = "blur(7px)";
    for (let i = 0; i < 8; i++) {
      g.fillStyle = GLASS[i];
      g.beginPath();
      g.moveTo(256, 470);
      g.arc(256, 470, 400, Math.PI + (i / 8) * Math.PI + 0.02, Math.PI + ((i + 1) / 8) * Math.PI - 0.02);
      g.fill();
    }
    const pool = new THREE.CanvasTexture(c);
    pool.colorSpace = THREE.SRGBColorSpace;
    return { tiles, pool };
  }, []);
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]} receiveShadow>
        <planeGeometry args={[34, 34]} />
        <meshStandardMaterial map={tiles} roughness={0.55} />
      </mesh>
      {[-3.4, 1.9].map((x, i) => (
        <mesh key={x} rotation={[-Math.PI / 2, 0, 0.5]} position={[x, 0.004 + i * 0.001, 1.9 - i * 0.5]}>
          <planeGeometry args={[4.4, 5]} />
          <meshBasicMaterial map={pool} transparent opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
      ))}
    </>
  );
}

/** Pollen drifting through the light. */
function Pollen({ count }: { count: number }) {
  const { geo, mat } = useMemo(() => {
    const r = rng(17);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [(r() - 0.5) * 11, r() * 5.4, (r() - 0.5) * 7]).flat(), 3));
    const mat = new THREE.ShaderMaterial({
      uniforms: wind,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uTime; varying float vA;
        void main(){
          vec3 p = position; float s = p.x * 7.3 + p.z * 3.1;
          p.y = mod(p.y + uTime * (0.05 + 0.03 * sin(s)), 5.4);
          p.x += sin(uTime * 0.31 + s) * 0.5; p.z += cos(uTime * 0.23 + s) * 0.35;
          vA = (0.4 + 0.6 * sin(uTime * 0.9 + s * 2.0)) * smoothstep(0.0, 0.6, p.y) * smoothstep(5.4, 4.4, p.y);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = 26.0 / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(1.0, 0.86, 0.5, 1.0) * smoothstep(0.5, 0.0, d) * max(vA, 0.0) * 0.6; }`,
    });
    return { geo, mat };
  }, [count]);
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

export function Glasshouse({ density }: { density: number }) {
  useFrame(({ clock }) => void (wind.uTime.value = clock.elapsedTime), -5);
  return (
    <>
      <Vista />
      <Turbines />
      <Frame />
      <Planting density={density} />
      <Floor />
      <Pollen count={density < 1 ? 60 : 130} />
    </>
  );
}
