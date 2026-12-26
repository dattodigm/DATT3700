"use client";

import { createContext, useContext, useMemo, useRef, type ReactNode } from "react";
import { useFrame, type ThreeElements } from "@react-three/fiber";
import { Html, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { petalBump } from "./textures";
import { INK, view, type PoseId, type SpecId } from "./view";

const smoother = THREE.MathUtils.smootherstep;

export type Lang = "zh" | "en";
export type Words = Record<Lang, string>;
export const LangCtx = createContext<Lang>("zh");
export const SpecCtx = createContext<SpecId>("sentivora");

const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);
const phys = (p: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(p);

/** One small set of materials, so every specimen is built from the same stock. */
export const M = {
  chrome: std({ color: "#eef1f2", metalness: 1, roughness: 0.12 }),
  steel: std({ color: "#aab1b5", metalness: 1, roughness: 0.36 }),
  gun: std({ color: "#272b2e", metalness: 0.95, roughness: 0.4 }),
  black: std({ color: "#0c0d0e", metalness: 0.1, roughness: 0.55 }),
  pcb: phys({ color: "#10251a", roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.25 }),
  gold: std({ color: "#dcb866", metalness: 1, roughness: 0.28 }),
  copper: std({ color: "#c98a5a", metalness: 1, roughness: 0.32 }),
  /** Anodised violet, for the curls at the heart of the Velcryn Lure. */
  violet: std({ color: "#6a4a9c", metalness: 0.9, roughness: 0.3 }),
  /** Smoked servo case: the gear train shows through. */
  servo: phys({ color: "#15181b", roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.1, transparent: true, opacity: 0.8 }),
  paper: std({ color: "#f4f4f0", roughness: 0.8 }),
  /** Potting soil at the foot of the lotus. */
  soil: std({ color: "#2f241b", roughness: 1 }),
  glass: phys({ color: "#ffffff", roughness: 0.03, transparent: true, opacity: 0.12, envMapIntensity: 0.35, depthWrite: false }),
  led: std({ color: "#101010", emissive: "#ff5338", emissiveIntensity: 2.2 }),
  /** The bead of light that stands for a message on a wire. */
  pulse: std({ color: "#101010", emissive: "#ffb03a", emissiveIntensity: 3 }),
  wire: {
    green: std({ color: "#3f7a45", roughness: 0.5 }),
    white: std({ color: "#eeeeea", roughness: 0.5 }),
    yellow: std({ color: "#d9a62e", roughness: 0.5 }),
    red: std({ color: "#c2402c", roughness: 0.5 }),
    black: std({ color: "#111315", roughness: 0.55 }),
  },
};
export type WireColour = keyof typeof M.wire;

/** Drafting lines and contact shadows on the floor. They fade when the plinths rise. */
export const lineMaterial = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.3 });
export const blobMaterial = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.5, toneMapped: false });

/** Cast resin with a pearl skin: light passes through and the surface shifts colour with the angle. */
export function pearl(glow?: string) {
  return phys({
    vertexColors: true,
    roughness: 0.24,
    transmission: 0.62,
    thickness: 0.32,
    ior: 1.34,
    iridescence: 1,
    iridescenceIOR: 1.7,
    iridescenceThicknessMinimum: 180,
    iridescenceThicknessMaximum: 520,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
    bumpMap: petalBump(),
    bumpScale: 1.1,
    emissive: new THREE.Color(glow ?? "#000000"),
    emissiveIntensity: 0,
  });
}

/** Colours a petal from its base to its tip, with a darker midrib. */
export function tint(geo: THREE.BufferGeometry, stops: [number, string][]) {
  const uv = geo.getAttribute("uv");
  const cols = stops.map(([at, c]) => [at, new THREE.Color(c)] as const);
  const out = new Float32Array(uv.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < uv.count; i++) {
    const v = uv.getY(i);
    let k = 0;
    while (k < cols.length - 2 && v > cols[k + 1][0]) k++;
    const [a, ca] = cols[k];
    const [b, cb] = cols[k + 1];
    c.copy(ca).lerp(cb, THREE.MathUtils.clamp((v - a) / (b - a), 0, 1));
    const rib = Math.exp(-Math.pow((uv.getX(i) - 0.5) * 9, 2)) * (1 - v) * 0.22;
    out[i * 3] = c.r * (1 - rib);
    out[i * 3 + 1] = c.g * (1 - rib);
    out[i * 3 + 2] = c.b * (1 - rib);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(out, 3));
  return geo;
}

type V3 = [number, number, number];
const ZERO: V3 = [0, 0, 0];

/** How far the drawer of boards has been pulled out of the box: it waits until the box is most of the way up. */
export const pulled = (spec: SpecId) => smoother(view.open[spec], 0.4, 1);

/**
 * A component of a specimen. It sits at `at` and travels by `off` as the specimen
 * is taken apart; parts with a higher `order` leave later. A named part gets a callout.
 */
export function Part({ at = ZERO, off = ZERO, order = 0, name, tag, side = "r", pin = ZERO, drawer = false, children }: { at?: V3; off?: V3; order?: number; name?: Words; tag?: string; side?: "l" | "r"; pin?: V3; /** Travels with the box under the specimen instead: out when the box stands open. */ drawer?: boolean; children: ReactNode }) {
  const spec = useContext(SpecCtx);
  const lang = useContext(LangCtx);
  const g = useRef<THREE.Group>(null);
  const label = useRef<HTMLDivElement>(null);
  useFrame(() => {
    const e = view.apart[spec];
    const k = drawer ? pulled(spec) : smoother(e, order * 0.07, 1);
    g.current?.position.set(at[0] + off[0] * k, at[1] + off[1] * k, at[2] + off[2] * k);
    if (label.current) {
      const o = view.named === spec ? THREE.MathUtils.smoothstep(e, 0.72, 0.96) : 0;
      label.current.style.opacity = String(o);
      label.current.style.visibility = o > 0.01 ? "visible" : "hidden";
    }
  });
  return (
    <group ref={g} position={at}>
      {children}
      {name && (
        <Html position={pin} zIndexRange={[18, 8]} style={{ pointerEvents: "none" }}>
          <div ref={label} className="callout" data-side={side} style={{ opacity: 0, visibility: "hidden" }}>
            <b>{tag}</b>
            <span>{name[lang]}</span>
          </div>
        </Html>
      )}
    </group>
  );
}

type GroupProps = ThreeElements["group"];

/** Hobby servo. The output shaft points along +Y. */
export function Servo(props: GroupProps) {
  return (
    <group {...props}>
      <RoundedBox args={[0.23, 0.2, 0.12]} radius={0.014} material={M.servo} castShadow />
      <RoundedBox args={[0.33, 0.02, 0.12]} radius={0.006} position={[0, 0.05, 0]} material={M.servo} castShadow />
      <mesh position={[-0.055, 0.118, 0]} material={M.servo}>
        <cylinderGeometry args={[0.058, 0.058, 0.04, 28]} />
      </mesh>
      <mesh position={[0.02, 0.112, 0]} material={M.servo}>
        <cylinderGeometry args={[0.028, 0.028, 0.03, 20]} />
      </mesh>
      <mesh position={[-0.055, 0.155, 0]} material={M.chrome}>
        <cylinderGeometry args={[0.02, 0.02, 0.04, 18]} />
      </mesh>
      {/* The gear train shows through the case */}
      <mesh position={[-0.02, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.gold}>
        <cylinderGeometry args={[0.05, 0.05, 0.06, 18]} />
      </mesh>
      <mesh position={[0.05, -0.03, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.steel}>
        <cylinderGeometry args={[0.04, 0.04, 0.08, 18]} />
      </mesh>
      <mesh position={[0, -0.01, 0.0612]} material={M.paper}>
        <planeGeometry args={[0.1, 0.045]} />
      </mesh>
      {[-0.145, 0.145].map((x) => (
        <mesh key={x} position={[x, 0.062, 0]} material={M.chrome}>
          <cylinderGeometry args={[0.012, 0.012, 0.012, 10]} />
        </mesh>
      ))}
    </group>
  );
}

let pinGeo: THREE.BufferGeometry | null = null;
function pins() {
  if (pinGeo) return pinGeo;
  const list: THREE.BufferGeometry[] = [];
  for (const x of [-0.112, 0.112])
    for (let i = 0; i < 15; i++) {
      const b = new THREE.BoxGeometry(0.009, 0.009, 0.05);
      b.translate(x, -0.2 + i * 0.0265, -0.012);
      list.push(b);
    }
  return (pinGeo = mergeGeometries(list)!);
}

/** ESP32 development board, lying in XY with its parts towards +Z. */
export function Board(props: GroupProps) {
  const led = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (led.current) led.current.visible = Math.sin(clock.elapsedTime * 5) > -0.3;
  });
  return (
    <group {...props}>
      <RoundedBox args={[0.27, 0.52, 0.014]} radius={0.006} material={M.pcb} castShadow />
      <RoundedBox args={[0.17, 0.2, 0.034]} radius={0.008} position={[0, 0.09, 0.022]} material={M.steel} castShadow />
      <mesh position={[0, 0.225, 0.009]} material={M.black}>
        <boxGeometry args={[0.17, 0.055, 0.006]} />
      </mesh>
      <mesh position={[0, 0.225, 0.0125]} material={M.gold}>
        <boxGeometry args={[0.14, 0.008, 0.002]} />
      </mesh>
      <RoundedBox args={[0.085, 0.06, 0.03]} radius={0.006} position={[0, -0.235, 0.02]} material={M.chrome} />
      <mesh position={[0, -0.08, 0.012]} material={M.black}>
        <boxGeometry args={[0.06, 0.06, 0.012]} />
      </mesh>
      <mesh position={[0.06, -0.15, 0.012]} material={M.black}>
        <boxGeometry args={[0.04, 0.03, 0.014]} />
      </mesh>
      {[-0.075, 0.075].map((x) => (
        <mesh key={x} position={[x, -0.215, 0.014]} material={M.steel}>
          <boxGeometry args={[0.034, 0.034, 0.016]} />
        </mesh>
      ))}
      {[-0.112, 0.112].map((x) => (
        <mesh key={x} position={[x, -0.015, 0.014]} material={M.black}>
          <boxGeometry args={[0.022, 0.41, 0.016]} />
        </mesh>
      ))}
      <mesh geometry={pins()} material={M.gold} />
      <mesh ref={led} position={[-0.06, -0.14, 0.012]} material={M.led}>
        <boxGeometry args={[0.014, 0.02, 0.008]} />
      </mesh>
    </group>
  );
}

/** Spur gear lying in XZ, with lightening holes. */
export function gearGeometry(radius: number, teeth: number, depth: number, bore = radius * 0.22) {
  const s = new THREE.Shape();
  const root = radius * 0.86;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const w = (Math.PI * 2) / teeth;
    const p = (r: number, f: number) => [Math.cos(a + w * f) * r, Math.sin(a + w * f) * r] as const;
    const pts = [p(root, 0), p(root, 0.22), p(radius, 0.36), p(radius, 0.64), p(root, 0.78)];
    pts.forEach(([x, y], k) => (i === 0 && k === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  }
  s.closePath();
  const hole = (x: number, y: number, r: number) => {
    const h = new THREE.Path();
    h.absarc(x, y, r, 0, Math.PI * 2, true);
    s.holes.push(h);
  };
  hole(0, 0, bore);
  if (radius > 0.1 && bore < radius * 0.3) for (let i = 0; i < 6; i++) hole(Math.cos((i / 6) * Math.PI * 2) * radius * 0.55, Math.sin((i / 6) * Math.PI * 2) * radius * 0.55, radius * 0.17);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: depth * 0.12, bevelThickness: depth * 0.12, bevelSegments: 2, curveSegments: 20 });
  g.translate(0, 0, -depth / 2);
  g.rotateX(Math.PI / 2);
  return g;
}

const Z = new THREE.Vector3(0, 0, 1);

/** A ribbed flexible arm: dark core, bright rings. */
export function Neck({ pts, radius = 0.024, every = 0.027 }: { pts: THREE.Vector3[]; radius?: number; every?: number }) {
  const { tube, rings } = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.5);
    const len = curve.getLength();
    const n = Math.max(2, Math.floor(len / every));
    const q = new THREE.Quaternion();
    const m = new THREE.Matrix4();
    const list: THREE.BufferGeometry[] = [];
    for (let i = 0; i <= n; i++) {
      const ring = new THREE.TorusGeometry(radius * 1.06, radius * 0.2, 6, 18);
      q.setFromUnitVectors(Z, curve.getTangentAt(i / n));
      ring.applyMatrix4(m.makeRotationFromQuaternion(q).setPosition(curve.getPointAt(i / n)));
      list.push(ring);
    }
    return { tube: new THREE.TubeGeometry(curve, Math.ceil(len * 36), radius, 10), rings: mergeGeometries(list)! };
  }, [pts, radius, every]);
  return (
    <>
      <mesh geometry={tube} material={M.steel} castShadow />
      <mesh geometry={rings} material={M.chrome} castShadow />
    </>
  );
}

/** A loose cable. In the system view a pulse of light runs along it. */
export function Wire({ pts, colour = "black", radius = 0.0075, phase = 0 }: { pts: THREE.Vector3[]; colour?: WireColour; radius?: number; phase?: number }) {
  const bead = useRef<THREE.Mesh>(null);
  const { curve, geo } = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.5);
    return { curve, geo: new THREE.TubeGeometry(curve, Math.max(12, Math.ceil(curve.getLength() * 30)), radius, 6) };
  }, [pts, radius]);
  useFrame(({ clock }) => {
    const b = bead.current;
    if (!b) return;
    b.visible = view.signal > 0.03;
    if (!b.visible) return;
    curve.getPointAt((clock.elapsedTime * 0.45 + phase) % 1, b.position);
    b.scale.setScalar(view.signal);
  });
  return (
    <>
      <mesh geometry={geo} material={M.wire[colour]} castShadow />
      <mesh ref={bead} visible={false} material={M.pulse}>
        <sphereGeometry args={[radius * 3.2, 10, 8]} />
      </mesh>
    </>
  );
}

/**
 * A cable from a fixed point to something on the drawer of boards. It hangs in two
 * straight runs and follows the drawer as it is pulled out.
 */
export function Lead({ from, to, travel, colour = "black", radius = 0.006, phase = 0 }: { from: V3; to: V3; travel: V3; colour?: WireColour; radius?: number; phase?: number }) {
  const spec = useContext(SpecCtx);
  const runs = useRef<(THREE.Mesh | null)[]>([]);
  const bead = useRef<THREE.Mesh>(null);
  const p = useMemo(() => ({ a: new THREE.Vector3(...from), mid: new THREE.Vector3(), b: new THREE.Vector3() }), [from]);
  useFrame(({ clock }) => {
    const k = pulled(spec);
    p.b.set(to[0] + travel[0] * k, to[1] + travel[1] * k, to[2] + travel[2] * k);
    // The slack is taken up as the drawer comes out.
    p.mid.copy(p.a).lerp(p.b, 0.45);
    p.mid.y = Math.min(p.a.y, p.b.y) + (Math.max(p.a.y, p.b.y) - Math.min(p.a.y, p.b.y)) * 0.12 * k;
    between(runs.current[0], p.a, p.mid, radius);
    between(runs.current[1], p.mid, p.b, radius);
    const b = bead.current;
    if (!b) return;
    b.visible = view.signal > 0.03;
    if (!b.visible) return;
    const t = (clock.elapsedTime * 0.6 + phase) % 1;
    if (t < 0.5) b.position.copy(p.a).lerp(p.mid, t * 2);
    else b.position.copy(p.mid).lerp(p.b, t * 2 - 1);
    b.scale.setScalar(view.signal);
  });
  return (
    <>
      {[0, 1].map((i) => (
        <mesh key={i} ref={(el) => void (runs.current[i] = el)} geometry={rod()} material={M.wire[colour]} />
      ))}
      <mesh ref={bead} visible={false} material={M.pulse}>
        <sphereGeometry args={[radius * 3.2, 10, 8]} />
      </mesh>
    </>
  );
}

let floorGeo: THREE.BufferGeometry | null = null;

/** A drafting circle under each specimen, with a soft shadow. The circle is there before the flower is. */
export function Turntable({ radius = 0.78, part }: { radius?: number; part: "lines" | "shadow" }) {
  const geo = (floorGeo ??= (() => {
    const p: number[] = [];
    const ring = (r: number, n = 96) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const b = ((i + 1) / n) * Math.PI * 2;
        p.push(Math.cos(a) * r, 0, Math.sin(a) * r, Math.cos(b) * r, 0, Math.sin(b) * r);
      }
    };
    ring(1);
    ring(0.86);
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const r = i % 6 ? 1.04 : 1.1;
      p.push(Math.cos(a), 0, Math.sin(a), Math.cos(a) * r, 0, Math.sin(a) * r);
    }
    for (const a of [0, Math.PI / 2]) p.push(Math.cos(a) * -1.25, 0, Math.sin(a) * -1.25, Math.cos(a) * 1.25, 0, Math.sin(a) * 1.25);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    return g;
  })());
  if (!blobMaterial.map) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    grad.addColorStop(0, "rgba(20,23,20,0.5)");
    grad.addColorStop(0.5, "rgba(20,23,20,0.16)");
    grad.addColorStop(1, "rgba(20,23,20,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    blobMaterial.map = new THREE.CanvasTexture(c);
  }
  if (part === "lines") return <lineSegments geometry={geo} material={lineMaterial} scale={radius} position={[0, 0.004, 0]} />;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]} scale={radius * 2.5} material={blobMaterial}>
      <planeGeometry />
    </mesh>
  );
}

const HUB = [[0, 0], [0.5, 0], [0.52, 0.02], [0.52, 0.06], [0.47, 0.1], [0.44, 0.1], [0.42, 0.14], [0, 0.14]].map(([x, y]) => new THREE.Vector2(x, y));
let boltGeo: THREE.BufferGeometry | null = null;

/** The foot every specimen stands on. The lotus has soil heaped on its foot. */
export function Hub({ scale = 1, soil = false }: { scale?: number; soil?: boolean }) {
  const bolts = (boltGeo ??= mergeGeometries(
    Array.from({ length: 12 }, (_, i) => {
      const b = new THREE.CylinderGeometry(0.014, 0.014, 0.02, 6);
      b.translate(Math.cos((i / 12) * Math.PI * 2) * 0.47, 0.105, Math.sin((i / 12) * Math.PI * 2) * 0.47);
      return b;
    }),
  )!);
  return (
    <group scale={scale}>
      <mesh material={M.gun} castShadow receiveShadow>
        <latheGeometry args={[HUB, 64]} />
      </mesh>
      <mesh position={[0, 0.062, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.chrome}>
        <torusGeometry args={[0.522, 0.008, 8, 80]} />
      </mesh>
      <mesh geometry={bolts} material={M.chrome} />
      {soil && (
        <mesh position={[0, 0.136, 0]} scale={[1, 0.14, 1]} material={M.soil} receiveShadow>
          <sphereGeometry args={[0.425, 40, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
      )}
    </group>
  );
}

/** A side note pinned to the model, shown only while one pose leads. */
export function Note({ at, when, from = 0, tag, name, side = "r" }: { at: V3; when: PoseId[]; /** Waits for this stage of the timeline. */ from?: number; tag: string; name: Words; side?: "l" | "r" }) {
  const lang = useContext(LangCtx);
  const label = useRef<HTMLDivElement>(null);
  const o = useRef(0);
  useFrame((_, dt) => {
    const want = !view.explore && when.includes(view.lead) && view.dress > 0.9 && view.grow > from - 0.3 ? 1 : 0;
    o.current += (want - o.current) * Math.min(1, dt * 5);
    if (!label.current) return;
    label.current.style.opacity = String(o.current);
    label.current.style.visibility = o.current > 0.01 ? "visible" : "hidden";
  });
  return (
    <Html position={at} zIndexRange={[18, 8]} style={{ pointerEvents: "none" }}>
      <div ref={label} className="callout" data-side={side} style={{ opacity: 0, visibility: "hidden" }}>
        <b>{tag}</b>
        <span>{name[lang]}</span>
      </div>
    </Html>
  );
}

const Y = new THREE.Vector3(0, 1, 0);
const span = new THREE.Vector3();

/** Stretches a unit cylinder (height 1 along Y, centred) from a to b. For push rods and links that move every frame. */
export function between(mesh: THREE.Object3D | null, a: THREE.Vector3, b: THREE.Vector3, radius: number) {
  if (!mesh) return;
  span.copy(b).sub(a);
  const len = span.length();
  mesh.position.copy(a).addScaledVector(span, 0.5);
  mesh.quaternion.setFromUnitVectors(Y, span.divideScalar(len || 1));
  mesh.scale.set(radius, len, radius);
}

let rodGeo: THREE.BufferGeometry | null = null;
export const rod = () => (rodGeo ??= new THREE.CylinderGeometry(1, 1, 1, 10));

/** Small geared DC motor: can, brush cap, gearbox and output shaft along +Z. */
export function GearMotor(props: GroupProps) {
  return (
    <group {...props}>
      <mesh position={[0, 0, -0.075]} rotation={[Math.PI / 2, 0, 0]} material={M.steel} castShadow>
        <cylinderGeometry args={[0.034, 0.034, 0.1, 24]} />
      </mesh>
      <mesh position={[0, 0, -0.131]} rotation={[Math.PI / 2, 0, 0]} material={M.black}>
        <cylinderGeometry args={[0.03, 0.034, 0.014, 24]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.016, 0, -0.146]} material={M.copper}>
          <boxGeometry args={[0.008, 0.02, 0.02]} />
        </mesh>
      ))}
      <RoundedBox args={[0.076, 0.064, 0.044]} radius={0.006} position={[0, 0, -0.003]} material={M.gold} castShadow />
      {[[-0.028, -0.022], [0.028, -0.022], [-0.028, 0.022], [0.028, 0.022]].map(([x, y]) => (
        <mesh key={`${x}${y}`} position={[x, y, 0.02]} rotation={[Math.PI / 2, 0, 0]} material={M.gun}>
          <cylinderGeometry args={[0.005, 0.005, 0.006, 8]} />
        </mesh>
      ))}
      <mesh position={[0, 0, 0.036]} rotation={[Math.PI / 2, 0, 0]} material={M.chrome}>
        <cylinderGeometry args={[0.008, 0.008, 0.04, 10]} />
      </mesh>
    </group>
  );
}

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
