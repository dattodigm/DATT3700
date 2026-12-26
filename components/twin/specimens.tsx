"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { getSim } from "@/lib/garden/sim";
import { petalGeometry, ribbonTube } from "./geometry";
import { Crate, MossCap, Plinth } from "./dress";
import { between, GearMotor, gearGeometry, Hub, M, Neck, Part, pearl, rod, Servo, SpecCtx, tint, Turntable, V, Wire, type WireColour, type Words } from "./kit";
import { breeze, Spring } from "./motion";
import { drawEye, rng } from "./textures";
import { drawLotusEye } from "@/lib/garden/lotus-eye";
import { ARRIVES, lifted, PLACES, POSES, reached, view, type Pose, type SpecId } from "./view";

const deg = THREE.MathUtils.degToRad;
type V3 = [number, number, number];

/** Moss is the heaviest thing in the scene, so phones get a thinner layer. */
let mossDensity = 1;
export const setMossDensity = (d: number) => void (mossDensity = d);

/**
 * Places a specimen, grows it in the timeline, moves it aside while another one is on show
 * and lifts it onto its plinth. Its boards live in the box underneath: `boards` says how
 * many, and what the drawing calls them when the box is cut open.
 */
function Specimen({ id, radius, boards, children }: { id: SpecId; radius: number; boards: { count: number; tag: string; name: Words; side?: "l" | "r" }; children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  const grow = useRef<THREE.Group>(null);
  const lift = useRef<THREE.Group>(null);
  const dir = useRef(id === "luminroot" ? -1 : 1);
  useFrame(() => {
    if (!g.current || !grow.current || !lift.current) return;
    const focus: Pose = view.mix > 0.5 ? POSES[view.to] : POSES[view.from];
    if (focus.focus && focus.focus !== id) dir.current = PLACES[id][0] < PLACES[focus.focus][0] ? -1 : 1;
    const a = view.aside[id];
    g.current.position.x = PLACES[id][0] + dir.current * 11 * a * a;
    g.current.visible = a < 0.98;
    grow.current.scale.setScalar(Math.max(0.001, reached(ARRIVES[id])));
    lift.current.position.y = lifted(id);
  });
  return (
    <SpecCtx value={id}>
      <group ref={g} position={PLACES[id]}>
        {/* The drafting circle is on the floor before anything is built. */}
        <Turntable radius={radius} part="lines" />
        <group ref={grow}>
          <Turntable radius={radius} part="shadow" />
          <Plinth id={id} />
          <Crate id={id} {...boards} />
          <group ref={lift}>
            {children}
            <MossCap id={id} density={mossDensity} />
          </group>
        </group>
      </group>
    </SpecCtx>
  );
}

/** Something that joins the timeline at a later stage than the specimen it belongs to. */
function Arrives({ stage, children }: { stage: number; children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => g.current?.scale.setScalar(Math.max(0.001, reached(stage))));
  return <group ref={g}>{children}</group>;
}

/* ---------------------------------------------------------------- Sentivora Bloom */

/** One shared canvas: both displays run the same node, as in the show. */
function useEyeTexture() {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 160;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  const atlas = useMemo(() => {
    const i = new Image();
    i.src = "/media/eye-anim-atlas.webp";
    return i;
  }, []);
  const next = useRef(0);
  useFrame(({ clock }) => {
    if (clock.elapsedTime < next.current) return;
    next.current = clock.elapsedTime + 1 / 30;
    drawEye((tex.image as HTMLCanvasElement).getContext("2d")!, 160, getSim().nodes.eye_anime_1, atlas);
    tex.needsUpdate = true;
  });
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

interface Bloom {
  id: number;
  at: V3;
  scale: number;
  eye: boolean;
  /** Petal colour from base to tip. */
  paint: [number, string][];
  /** Which of the two DC motors opens and closes this flower. */
  drive: 0 | 1;
}

/**
 * flower1..flower4 of the face tracking node. The last one is the one taken apart, and the first to be built.
 * Two DC motors work the four of them, two flowers each, paired crosswise: upper left with lower right, upper right with lower left.
 */
const BLOOMS: Bloom[] = [
  { id: 0, at: [-0.62, 2.3, -0.3], scale: 0.8, eye: false, drive: 0, paint: [[0, "#ffffff"], [0.35, "#cfe0ff"], [0.75, "#3f6cf5"], [1, "#1a2fb0"]] },
  { id: 1, at: [0.66, 2.08, -0.36], scale: 0.84, eye: false, drive: 1, paint: [[0, "#ffffff"], [0.3, "#fff1c4"], [0.7, "#ffb640"], [1, "#e0661a"]] },
  { id: 2, at: [-0.36, 1.42, 0.2], scale: 0.94, eye: true, drive: 1, paint: [[0, "#ffd9cf"], [0.18, "#ff5a3c"], [0.6, "#e01f2d"], [1, "#8e0c22"]] },
  { id: 3, at: [0.46, 1.26, 0.32], scale: 1, eye: true, drive: 0, paint: [[0, "#ffffff"], [0.55, "#fff3f4"], [0.82, "#ffc3d2"], [1, "#f0668f"]] },
];

/** Where the two motors stand on the foot, and the colour of the lines they pull. */
const DRIVES: { at: V3; line: WireColour }[] = [
  { at: [-0.15, 0.14, 0.3], line: "yellow" },
  { at: [0.15, 0.14, 0.3], line: "green" },
];

let bladeGeo: THREE.BufferGeometry | null = null;
const blade = () => (bladeGeo ??= petalGeometry({ length: 0.24, width: 0.09, belly: 0.4, curl: -0.7, cup: 0.5, claw: 0.3, thickness: 0.008, detail: 0.45 }));
let bezelBolts: THREE.BufferGeometry | null = null;
const boltRing = () =>
  (bezelBolts ??= mergeGeometries(
    Array.from({ length: 10 }, (_, i) => {
      const b = new THREE.CylinderGeometry(0.009, 0.009, 0.014, 6);
      b.rotateX(Math.PI / 2);
      b.translate(Math.cos((i / 10) * Math.PI * 2) * 0.1, Math.sin((i / 10) * Math.PI * 2) * 0.1, 0);
      return b;
    }),
  )!);

/** The gear pair behind every Sentivora flower: a small pinion turns the ring that works the petals. */
const RING = { r: 0.126, teeth: 34 };
const PINION = { r: 0.034, teeth: 9 };
const PINION_AT = -Math.PI / 3;
let ringGeo: THREE.BufferGeometry | null = null;
let pinionGeo: THREE.BufferGeometry | null = null;
let driveGeo: THREE.BufferGeometry | null = null;

function SentivoraHead({ bloom, eyeTex }: { bloom: Bloom; eyeTex: THREE.Texture }) {
  const head = useRef<THREE.Group>(null);
  const pitch = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const pinion = useRef<THREE.Mesh>(null);
  const screen = useRef<THREE.MeshBasicMaterial>(null);
  const petals = useRef<(THREE.Group | null)[]>([]);
  // Only the last bloom comes apart, so the cluster stays readable.
  const x = bloom.id === 3 ? 1 : 0;
  const parts = useMemo(() => {
    const r = rng(bloom.id * 31 + 7);
    return {
      mat: pearl(),
      list: Array.from({ length: 6 }, (_, i) => {
        const inner = i % 2;
        return {
          geo: tint(
            petalGeometry({ length: 0.5 + r() * 0.08 - inner * 0.03, width: (bloom.id === 2 ? 0.29 : 0.245) + r() * 0.03, belly: 0.56, curl: -0.5 + r() * 0.3, tip: 0.3 + r() * 0.7, cup: 0.42, fold: 0.09, ruffle: 0.4, claw: 0.24, thickness: 0.012, seed: bloom.id * 10 + i, detail: 1.3 }),
            bloom.paint,
          ),
          angle: (i / 6) * Math.PI * 2 + (r() - 0.5) * 0.14,
          // How far this petal leans out when the flower is fully open.
          reach: 1.22 - inner * 0.14 + (r() - 0.5) * 0.14,
          lift: inner * 0.018,
          spring: new Spring(0, 2.3 + r() * 0.9, 0.24),
          // The ring does not push every petal at the same moment.
          follow: new Spring(0.7, 1.5 + r() * 0.8, 0.7),
        };
      }),
      yaw: new Spring(0, 1.9 - bloom.id * 0.14, 0.52),
      pitch: new Spring(-10, 1.7 - bloom.id * 0.1, 0.5),
    };
  }, [bloom]);

  useFrame(({ clock }, dt) => {
    const sim = getSim();
    const n = sim.nodes.face_track_1;
    if (!head.current || !pitch.current) return;
    const t = clock.elapsedTime;
    const still = x * THREE.MathUtils.smoothstep(view.apart.sentivora, 0, 0.5);
    const yaw = THREE.MathUtils.lerp(parts.yaw.step(n.pan[bloom.id] - 90, dt), 68, still);
    const tilt = THREE.MathUtils.lerp(parts.pitch.step((n.tilt[bloom.id] - 130) * 0.9 - 10, dt), -4, still);
    head.current.rotation.y = deg(yaw);
    pitch.current.rotation.x = deg(tilt);
    // One of the two DC motors opens and closes this flower, and its partner, through gears.
    const open = THREE.MathUtils.lerp(sim.nodes.F7OWER_00.open[bloom.drive], 0.9, still);
    if (ring.current) ring.current.rotation.y = open * 1.9;
    if (pinion.current) pinion.current.rotation.y = -open * 1.9 * (RING.teeth / PINION.teeth);
    screen.current?.color.setScalar(view.eyes);
    const shiver = sim.reactor.current === "ALERT" ? 0.02 : 0;
    parts.list.forEach((p, i) => {
      const g = petals.current[i];
      if (!g) return;
      const own = p.follow.step(open, dt);
      // Petals trail the head as it swings, each at its own pace.
      const drag = -Math.cos(p.angle) * parts.pitch.v * 0.0011 - Math.sin(p.angle) * parts.yaw.v * 0.0011;
      const flex = p.spring.step(THREE.MathUtils.clamp(drag, -0.35, 0.35) + breeze(t * 1.3 + i * 0.7, bloom.at[0]) * 0.03, dt);
      g.rotation.x = Math.PI / 2 - THREE.MathUtils.lerp(0.56, p.reach, own) - flex + Math.sin(t * 41 + i * 2.1) * shiver;
    });
  });

  const mx = Math.cos(PINION_AT) * (RING.r + PINION.r - 0.012);
  const my = Math.sin(PINION_AT) * (RING.r + PINION.r - 0.012);
  return (
    <group position={bloom.at}>
      <Part off={[0.06 * x, -0.62 * x, 0]} order={5} name={x ? { zh: "水平舵机", en: "Pan servo" } : undefined} tag="05" pin={[0.12, -0.36, -0.2]}>
        <Servo position={[0.044, -0.36, -0.2]} scale={0.8} />
      </Part>
      <group ref={head}>
        <Part off={[0, -0.26 * x, 0]} order={4}>
          <mesh position={[0, -0.205, -0.2]} material={M.chrome} castShadow>
            <boxGeometry args={[0.34, 0.014, 0.1]} />
          </mesh>
          <mesh position={[-0.16, -0.1, -0.2]} material={M.chrome} castShadow>
            <boxGeometry args={[0.014, 0.22, 0.1]} />
          </mesh>
          <mesh position={[0.16, -0.1, -0.2]} material={M.chrome} castShadow>
            <boxGeometry args={[0.014, 0.22, 0.1]} />
          </mesh>
        </Part>
        <Part off={[0, 0.62 * x, 0]} order={3} name={x ? { zh: "俯仰舵机", en: "Tilt servo" } : undefined} tag="04" pin={[-0.2, -0.05, -0.2]}>
          <Servo position={[-0.3, -0.044, -0.2]} rotation={[0, 0, -Math.PI / 2]} scale={0.8} />
        </Part>
        <group ref={pitch} position={[0, 0, -0.2]}>
          <group position={[0, 0, 0.2]} scale={bloom.scale}>
            <Part order={2}>
              <mesh position={[0, 0, -0.1]} rotation={[Math.PI / 2, 0, 0]} material={M.chrome} castShadow>
                <cylinderGeometry args={[0.118, 0.04, 0.2, 40]} />
              </mesh>
              <mesh position={[0, 0, -0.2]} rotation={[0, 0, Math.PI / 2]} material={M.gun}>
                <cylinderGeometry args={[0.03, 0.03, 0.3, 16]} />
              </mesh>
              {Array.from({ length: 6 }, (_, i) => (
                <group key={i} rotation={[0, 0, ((i + 0.5) / 6) * Math.PI * 2]}>
                  <mesh geometry={blade()} position={[0, 0.07, -0.01]} rotation={[0.5, 0, 0]} material={M.chrome} castShadow />
                </group>
              ))}
            </Part>
            {/* Ring gear: it turns a little way and the petals open or close */}
            <Part off={[0, 0, 0.24 * x]} order={1.6}>
              <group position={[0, 0, 0.014]} rotation={[Math.PI / 2, 0, 0]}>
                <mesh ref={ring} geometry={(ringGeo ??= gearGeometry(RING.r, RING.teeth, 0.018, 0.074))} material={M.gold} castShadow />
              </group>
            </Part>
            {/* Pinion: the end of the line that comes up from a motor at the foot */}
            <Part off={[0.07 * x, -0.1 * x, 0.24 * x]} order={2.4}>
              <group position={[mx, my, 0.014]} rotation={[Math.PI / 2, 0, 0]}>
                <mesh ref={pinion} geometry={(pinionGeo ??= gearGeometry(PINION.r, PINION.teeth, 0.022, 0.008))} material={M.steel} castShadow />
              </group>
              <mesh position={[mx, my, -0.03]} rotation={[Math.PI / 2, 0, 0]} material={M.gun}>
                <cylinderGeometry args={[0.012, 0.016, 0.07, 12]} />
              </mesh>
            </Part>
            <Part off={[0, 0, 0.52 * x]} order={1} name={x ? { zh: "树脂花瓣", en: "Resin petals" } : undefined} tag="02" pin={[0.24, 0.42, 0.05]}>
              <group position={[0, 0, 0.055]}>
                {parts.list.map((p, i) => (
                  <group key={i} rotation={[0, 0, p.angle]}>
                    <Part at={[0, 0.07, p.lift]} off={[0, 0.2 * x, 0]} order={1}>
                      <group ref={(el) => void (petals.current[i] = el)}>
                        <mesh geometry={p.geo} material={parts.mat} castShadow receiveShadow />
                      </group>
                    </Part>
                  </group>
                ))}
              </group>
            </Part>
            {bloom.eye ? (
              <>
                <Part off={[0, 0, 0.92 * x]} order={0.6}>
                  <mesh position={[0, 0, 0.1]} rotation={[Math.PI / 2, 0, 0]} material={M.black}>
                    <cylinderGeometry args={[0.116, 0.112, 0.05, 48]} />
                  </mesh>
                  <mesh position={[0, 0, 0.125]} material={M.chrome}>
                    <torusGeometry args={[0.112, 0.009, 10, 56]} />
                  </mesh>
                  <mesh geometry={boltRing()} position={[0, 0, 0.074]} scale={1.22} material={M.chrome} />
                </Part>
                <Part off={[0, 0, 1.24 * x]} order={0.3} name={x ? { zh: "圆形屏幕", en: "Round display" } : undefined} tag="01" pin={[0.1, 0.04, 0.13]}>
                  <mesh position={[0, 0, 0.127]}>
                    <circleGeometry args={[0.106, 56]} />
                    <meshBasicMaterial ref={screen} map={eyeTex} toneMapped={false} />
                  </mesh>
                  <mesh position={[0, 0, 0.12]} rotation={[Math.PI / 2, 0, 0]} material={M.pcb}>
                    <cylinderGeometry args={[0.108, 0.108, 0.01, 40]} />
                  </mesh>
                </Part>
                {/* Cover glass, so the display catches the light */}
                <Part off={[0, 0, 1.52 * x]}>
                  <mesh position={[0, 0, 0.115]} scale={[1, 1, 0.34]} material={M.glass}>
                    <sphereGeometry args={[0.107, 40, 14, 0, Math.PI * 2, 0, Math.PI]} />
                  </mesh>
                </Part>
              </>
            ) : (
              <Stamens seed={bloom.id} drive={bloom.drive} />
            )}
          </group>
        </group>
      </group>
    </group>
  );
}

/** Fibre stamens with lit tips, in place of pollen. They take the colour of the motor board's LED when it is on. */
function Stamens({ seed, drive }: { seed: number; drive: Bloom["drive"] }) {
  const { stalks, tips, mat } = useMemo(() => {
    const r = rng(seed + 400);
    const stalks: THREE.BufferGeometry[] = [];
    const tips: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 23; i++) {
      const a = i * 2.4;
      const rad = 0.012 + Math.sqrt(i / 23) * 0.06;
      const h = 0.12 + r() * 0.09;
      const end = V(Math.cos(a) * rad * 2, Math.sin(a) * rad * 2, h);
      stalks.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(Math.cos(a) * rad * 0.7, Math.sin(a) * rad * 0.7, 0), V(Math.cos(a) * rad, Math.sin(a) * rad, h * 0.6), end), 8, 0.0035, 5));
      const tip = new THREE.SphereGeometry(0.01, 8, 6);
      tip.translate(end.x, end.y, end.z);
      tips.push(tip);
    }
    return { stalks: mergeGeometries(stalks)!, tips: mergeGeometries(tips)!, mat: new THREE.MeshStandardMaterial({ color: "#fff6d0", emissive: "#ffd24a", emissiveIntensity: 1.2 }) };
  }, [seed]);
  const tmp = useMemo(() => new THREE.Color(), []);
  useFrame((_, dt) => {
    const [r, g, b] = getSim().nodes.F7OWER_00.led[drive];
    const on = r + g + b > 0;
    tmp.setRGB(on ? r / 255 : 1, on ? g / 255 : 0.82, on ? b / 255 : 0.29);
    mat.emissive.lerp(tmp, Math.min(1, dt * 8));
    mat.emissiveIntensity += ((on ? 2.6 : 1.2) - mat.emissiveIntensity) * Math.min(1, dt * 8);
  });
  return (
    <group position={[0, 0, 0.05]}>
      <mesh scale={[1, 1, 0.5]} material={M.chrome}>
        <sphereGeometry args={[0.08, 28, 16]} />
      </mesh>
      <mesh geometry={stalks} material={M.steel} />
      <mesh geometry={tips} material={mat} />
    </group>
  );
}

/** Aims the four pan/tilt pairs at the visitor and pushes degrees into the node. */
function Tracker() {
  const { camera } = useThree();
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), d: new THREE.Vector3() }), []);
  useFrame(() => {
    const sim = getSim();
    const node = sim.nodes.face_track_1;
    if (!node.isTracking) return;
    if (!sim.face) {
      // Nobody there: heads hang slightly and drift.
      const t = sim.now / 1000;
      for (let i = 0; i < 4; i++) node.setTarget(i, 90 + Math.sin(t * 0.35 + i * 1.7) * 14, 143 + Math.sin(t * 0.5 + i) * 4);
      return;
    }
    tmp.p.set(sim.face.x * 2 - 1, 1 - sim.face.y * 2, 0.5).unproject(camera);
    tmp.d.copy(tmp.p).sub(camera.position).normalize();
    tmp.p.copy(camera.position).addScaledVector(tmp.d, Math.min(3.4, camera.position.z * 0.5));
    const up = lifted("sentivora");
    for (const b of BLOOMS) {
      const dx = tmp.p.x - b.at[0] - PLACES.sentivora[0];
      const dy = tmp.p.y - b.at[1] - up;
      const dz = tmp.p.z - b.at[2] - PLACES.sentivora[2];
      const yaw = THREE.MathUtils.radToDeg(Math.atan2(dx, Math.max(0.4, dz)));
      const elev = THREE.MathUtils.radToDeg(Math.atan2(dy, Math.hypot(dx, dz)));
      node.setTarget(b.id, 90 + yaw, 130 - (elev - 10) / 0.9);
    }
  });
  return null;
}

/** The two geared DC motors at the foot of the cluster. Each one opens and closes two flowers. */
function PetalDrive() {
  const gears = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const open = getSim().nodes.F7OWER_00.open;
    gears.current.forEach((g, i) => {
      if (g) g.rotation.y = open[i] * 11 * (i ? -1 : 1);
    });
  });
  return (
    <Part off={[0.46, -0.02, 0.8]} order={5.5} name={{ zh: "直流电机 ×2 · 各带两朵花，交叉成对", en: "2 DC motors · two flowers each, crosswise" }} tag="03" pin={[0.23, 0.3, 0.3]}>
      {DRIVES.map((d, i) => (
        <group key={i} position={d.at}>
          <mesh position={[0, 0.012, 0]} material={M.gun}>
            <cylinderGeometry args={[0.05, 0.056, 0.03, 24]} />
          </mesh>
          <group position={[0, 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={1.2}>
            <GearMotor />
          </group>
          <mesh ref={(el) => void (gears.current[i] = el)} geometry={(driveGeo ??= gearGeometry(0.058, 14, 0.02, 0.01))} position={[0, 0.262, 0]} material={M.gold} castShadow />
        </group>
      ))}
    </Part>
  );
}

export function SentivoraBloom() {
  const eyeTex = useEyeTexture();
  const necks = useMemo(
    () =>
      BLOOMS.map((b) => {
        const pts = [V(b.at[0] * 0.42, 0.13, b.at[2] * 0.4 - 0.1), V(b.at[0] * 0.5, b.at[1] * 0.42, b.at[2] - 0.62), V(b.at[0], b.at[1] - 0.78, b.at[2] - 0.34), V(b.at[0], b.at[1] - 0.47, b.at[2] - 0.2)];
        const curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.5);
        // The line from this flower's motor winds loosely up the arm to the gears behind the petals.
        const d = DRIVES[b.drive].at;
        const line = [V(d[0], d[1] + 0.275, d[2]), V(d[0] * 0.5 + pts[0].x * 0.5, 0.36, d[2] * 0.45 + pts[0].z * 0.55), ...Array.from({ length: 8 }, (_, i) => curve.getPointAt(0.17 + i * 0.116).add(V(Math.cos(i * 2.2 + b.id) * 0.045, 0, Math.sin(i * 2.2 + b.id) * 0.045))), V(b.at[0] + 0.1, b.at[1] - 0.42, b.at[2] - 0.14)];
        const slack = [V(b.at[0] - 0.24, b.at[1] - 0.1, b.at[2] - 0.26), V(b.at[0] - 0.3, b.at[1] - 0.4, b.at[2] - 0.3), V(b.at[0] - 0.14, b.at[1] - 0.62, b.at[2] - 0.34), V(b.at[0] - 0.02, b.at[1] - 0.56, b.at[2] - 0.3)];
        return { pts, line, slack };
      }),
    [],
  );
  return (
    <Specimen id="sentivora" radius={1.02} boards={{ count: 3, tag: "06", name: { zh: "ESP32 · 藏在木箱底座里", en: "ESP32 · hidden in the box base" } }}>
      <Tracker />
      <Hub />
      {/* The pair of motors belongs to the base that carries all four flowers. */}
      <Arrives stage={2}>
        <PetalDrive />
      </Arrives>
      {BLOOMS.map((b, i) => (
        // The story starts with one flower that follows you. The other three come with the eight-servo base.
        <Arrives key={b.id} stage={b.id === 3 ? 1 : 2}>
          <Neck pts={necks[i].pts} />
          <Wire pts={necks[i].line} colour={DRIVES[b.drive].line} phase={i * 0.23} />
          <Wire pts={necks[i].slack} colour="black" radius={0.006} phase={i * 0.4 + 0.5} />
          <SentivoraHead bloom={b} eyeTex={eyeTex} />
        </Arrives>
      ))}
    </Specimen>
  );
}

/* ---------------------------------------------------------------- Luminroot Veil */

const CUP = [[0.112, -0.13], [0.13, -0.125], [0.17, -0.06], [0.205, 0.02], [0.2, 0.08], [0.17, 0.11], [0.13, 0.1]].map(([x, y]) => new THREE.Vector2(x, y));
const LOTUS: [number, string][] = [[0, "#5560e8"], [0.12, "#c9d0ff"], [0.3, "#ffffff"], [0.8, "#ffffff"], [0.93, "#a9c8ff"], [1, "#2f5cf0"]];

/**
 * The lotus mechanism, as built: the servo stands upright beside the stem and its horn
 * swings in a vertical plane. A pin on the horn rides in a yoke at the foot of a push rod
 * that runs straight up, parallel to the stem, to a runner sliding on it. A short link
 * from the runner works a lug at the foot of every outer petal.
 * Rod up, petals open; rod down, the flower is pulled shut.
 */
const LOTUS_RIG = {
  /** Servo body centre. Its shaft comes out 0.055 lower, towards the viewer. */
  servo: [0.215, 0.5, -0.155] as V3,
  pivot: V(0.215, 0.445, 0.034),
  horn: 0.069,
  /** The push rod stands this far from the stem. */
  rod: 0.085,
  /** Height of the runner with the servo at 90 degrees. */
  runner: 0.98,
  tab: 0.07,
  hinge: { r: 0.15, y: 1.34 },
  lug: 0.105,
  /** The round display lies on the soil at the foot of the flower, not in its heart. */
  eye: [-0.15, 0.235, 0.21] as V3,
};

/** The lotus's round GC9A01. Only the patch around the eye is redrawn, as in the firmware. */
function useLotusEye() {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 240;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  const drawn = useRef(-1);
  useFrame(({ clock }) => {
    const eye = getSim().nodes.sue_1.eye;
    if (eye.frames === drawn.current) return;
    drawn.current = eye.frames;
    drawLotusEye((tex.image as HTMLCanvasElement).getContext("2d")!, eye, clock.elapsedTime);
    tex.needsUpdate = true;
  });
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

export function LuminrootVeil() {
  const petals = useRef<(THREE.Group | null)[]>([]);
  const links = useRef<(THREE.Mesh | null)[]>([]);
  const slide = useRef<THREE.Group>(null);
  const horn = useRef<THREE.Group>(null);
  const lamp = useRef<THREE.PointLight>(null);
  const eyeTex = useLotusEye();
  const parts = useMemo(() => {
    const r = rng(23);
    const whorl = (n: number, inner: boolean) =>
      Array.from({ length: n }, (_, i) => ({
        inner,
        angle: (i / n) * Math.PI * 2 + (inner ? Math.PI / n : 0) + 0.35,
        geo: tint(
          petalGeometry({ length: (inner ? 0.6 : 0.84) + r() * 0.05, width: inner ? 0.46 : 0.68, belly: 0.56, curl: 1.0, tip: -0.75 - r() * 0.3, cup: 0.6, fold: 0.05, ruffle: 0.14, round: 0.5, claw: 0.42, thickness: 0.016, seed: 60 + i + (inner ? 9 : 0), detail: 1.4 }),
          LOTUS,
        ),
        // Rigid links leave little play: each petal only lags the runner by a breath.
        spring: new Spring(0.82, 2.6 - ((i * 2) % 5) * 0.22, 0.6),
        lift: ((i * 2) % 5) * 0.8,
      }));
    return {
      list: [...whorl(5, false), ...whorl(5, true)],
      mat: pearl("#5a78ff"),
      screen: new THREE.MeshBasicMaterial({ map: eyeTex, toneMapped: false }),
      bud: new THREE.MeshStandardMaterial({ color: "#eef3ff", roughness: 0.5, emissive: "#8fb4ff", emissiveIntensity: 0.3 }),
      // Both leads go down through the soil to the board in the box.
      wires: [
        [V(0.215, 0.41, -0.2), V(0.27, 0.32, -0.22), V(0.25, 0.24, -0.16), V(0.17, 0.18, -0.12)],
        [V(-0.21, 0.225, 0.11), V(-0.25, 0.255, 0.04), V(-0.17, 0.19, -0.03)],
      ],
      servo: new Spring(28, 3.2, 1),
      a: new THREE.Vector3(),
      b: new THREE.Vector3(),
    };
  }, [eyeTex]);

  useFrame(({ clock }, dt) => {
    const R = LOTUS_RIG;
    const t = clock.elapsedTime;
    const sue = getSim().nodes.sue_1;
    // Servo degrees, 50 shut to 130 open, become the swing of the horn about level.
    const swing = deg(parts.servo.step(sue.angle - 90, dt));
    const rise = Math.sin(swing) * R.horn;
    if (horn.current) horn.current.rotation.z = -swing;
    if (slide.current) slide.current.position.y = rise;
    const o = sue.openness;
    let sum = 0;
    parts.list.forEach((p, i) => {
      const own = p.spring.step(o, dt);
      sum += own / parts.list.length;
      const lean = 4 + own * (p.inner ? 40 : 62 + p.lift * 2) + breeze(t * 1.2 + i, -1.3) * 1.2 * own;
      const g = petals.current[i];
      // Closed petals meet at the tip; a breath keeps the open flower alive.
      if (g) g.rotation.x = -deg(lean);
      if (p.inner) return;
      // The lug points inwards from the hinge and rises as the petal leans out.
      const out = R.hinge.r - Math.cos(deg(lean)) * R.lug;
      parts.a.set(-Math.sin(p.angle) * R.tab, R.runner + rise + 0.014, -Math.cos(p.angle) * R.tab);
      parts.b.set(-Math.sin(p.angle) * out, R.hinge.y + Math.sin(deg(lean)) * R.lug, -Math.cos(p.angle) * out);
      between(links.current[i], parts.a, parts.b, 0.0048);
    });
    // "Glows softly in darkness", and goes dark when it seals shut.
    const glow = sum * (0.85 + Math.sin(t * 1.1) * 0.15);
    parts.mat.emissiveIntensity = 0.03 + glow * 0.14;
    parts.bud.emissiveIntensity = 0.2 + glow * 1.3;
    if (lamp.current) lamp.current.intensity = glow * 0.8;
    parts.screen.color.setScalar(view.eyes);
  });

  const R = LOTUS_RIG;
  const rodLength = R.runner - R.pivot.y;
  return (
    <Specimen id="luminroot" radius={0.92} boards={{ count: 1, tag: "05", side: "l", name: { zh: "ESP32 · 藏在木箱底座里", en: "ESP32 · hidden in the box base" } }}>
      <Hub scale={0.95} soil />
      {/* A slim fixed stem carries the flower; everything that moves runs beside it */}
      <mesh position={[0, 0.66, 0]} material={M.chrome} castShadow>
        <cylinderGeometry args={[0.018, 0.022, 1.08, 20]} />
      </mesh>
      {[0.62, 0.8].map((y) => (
        <group key={y} position={[0, y, 0]}>
          <mesh position={[R.rod / 2, 0, 0]} material={M.chrome}>
            <boxGeometry args={[R.rod, 0.016, 0.016]} />
          </mesh>
          <mesh position={[R.rod, 0, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.chrome}>
            <torusGeometry args={[0.017, 0.007, 8, 20]} />
          </mesh>
        </group>
      ))}
      <Wire pts={parts.wires[0]} colour="yellow" phase={0.1} />
      <Wire pts={parts.wires[1]} colour="white" radius={0.006} phase={0.6} />
      <Part off={[0.62, -0.02, 0.3]} order={5} name={{ zh: "舵机 · 竖直安装", en: "Servo · mounted upright" }} tag="04" pin={[0.36, 0.52, -0.1]}>
        {/* A spine behind the servo, tied to the stem by two arms */}
        <mesh position={[R.servo[0], 0.43, -0.262]} material={M.chrome} castShadow>
          <boxGeometry args={[0.06, 0.62, 0.012]} />
        </mesh>
        {[0.2, 0.7].map((y) => (
          <group key={y}>
            <mesh position={[R.servo[0] / 2, y, -0.262]} material={M.chrome}>
              <boxGeometry args={[R.servo[0], 0.024, 0.012]} />
            </mesh>
            <mesh position={[0, y, -0.131]} material={M.chrome}>
              <boxGeometry args={[0.024, 0.024, 0.262]} />
            </mesh>
          </group>
        ))}
        <group position={R.servo} rotation={[0, 0, Math.PI / 2]}>
          <group rotation={[Math.PI / 2, 0, 0]}>
            <Servo />
          </group>
        </group>
        {/* The horn swings up and down beside the stem */}
        <group ref={horn} position={R.pivot}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={M.paper} castShadow>
            <cylinderGeometry args={[0.03, 0.03, 0.014, 24]} />
          </mesh>
          <mesh position={[-R.horn / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={M.paper} castShadow>
            <capsuleGeometry args={[0.015, R.horn, 4, 10]} />
          </mesh>
          <mesh position={[0, 0, 0.01]} rotation={[Math.PI / 2, 0, 0]} material={M.chrome}>
            <cylinderGeometry args={[0.011, 0.011, 0.012, 12]} />
          </mesh>
          <mesh position={[-R.horn, 0, -0.018]} rotation={[Math.PI / 2, 0, 0]} material={M.steel}>
            <cylinderGeometry args={[0.0075, 0.0075, 0.06, 10]} />
          </mesh>
        </group>
      </Part>
      <Part off={[-0.5, 0.06, 0.2]} order={4} name={{ zh: "竖直连杆 · 上推开花，下拉合拢", en: "Push rod · up opens, down shuts" }} tag="03" side="l" pin={[R.rod - 0.02, 0.74, 0]}>
        <group ref={slide}>
          {/* Yoke: the horn's pin slides sideways in it, so the rod only moves up and down */}
          {[-0.013, 0.013].map((y) => (
            <mesh key={y} position={[R.rod + 0.045, R.pivot.y + y, 0]} material={M.gold} castShadow>
              <boxGeometry args={[0.13, 0.008, 0.018]} />
            </mesh>
          ))}
          {[-0.018, 0.108].map((x) => (
            <mesh key={x} position={[R.rod + x, R.pivot.y, 0]} material={M.gold}>
              <boxGeometry args={[0.008, 0.034, 0.018]} />
            </mesh>
          ))}
          <mesh position={[R.rod, R.pivot.y + rodLength / 2, 0]} material={M.gold} castShadow>
            <cylinderGeometry args={[0.0085, 0.0085, rodLength, 12]} />
          </mesh>
          {/* Runner: a sleeve on the stem with a plate the links hang from */}
          <group position={[0, R.runner, 0]}>
            <mesh material={M.gold} castShadow>
              <cylinderGeometry args={[0.034, 0.034, 0.05, 24]} />
            </mesh>
            <mesh position={[0, 0.014, 0]} material={M.gold} castShadow>
              <cylinderGeometry args={[R.tab + 0.012, R.tab + 0.012, 0.008, 30]} />
            </mesh>
            <mesh position={[R.rod / 2, -0.012, 0]} material={M.gold}>
              <boxGeometry args={[R.rod, 0.014, 0.02]} />
            </mesh>
          </group>
        </group>
        {parts.list.map((p, i) => (p.inner ? null : <mesh key={i} ref={(el) => void (links.current[i] = el)} geometry={rod()} material={M.steel} />))}
      </Part>
      <Part off={[0, 0.5, 0]} order={3}>
        <mesh position={[0, 1.3, 0]} castShadow material={M.chrome}>
          <latheGeometry args={[CUP, 48]} />
        </mesh>
        <mesh geometry={boltRing()} position={[0, 1.39, 0]} rotation={[Math.PI / 2, 0, 0]} scale={1.95} material={M.gun} />
      </Part>
      {/* The heart of the flower: a bud that glows while the petals are open */}
      <Part off={[0, 1.0, 0]} order={2}>
        <mesh position={[0, 1.36, 0]} material={M.gun}>
          <cylinderGeometry args={[0.014, 0.022, 0.2, 14]} />
        </mesh>
        <mesh position={[0, 1.49, 0]} scale={[1, 1.25, 1]} material={parts.bud}>
          <sphereGeometry args={[0.05, 24, 16]} />
        </mesh>
        <pointLight ref={lamp} position={[0, 1.62, 0]} color="#9fc4ff" distance={2.2} />
      </Part>
      {/* The eye is not in the flower: it lies on the soil at its foot and looks up at the visitor. */}
      <Part off={[-0.52, 0.05, 0.62]} order={5} name={{ zh: "圆形屏幕 · 在花脚下的土壤上", en: "Round display · on the soil at its foot" }} tag="02" side="l" pin={[R.eye[0] - 0.09, R.eye[1] + 0.02, R.eye[2] + 0.02]}>
        <group position={R.eye} rotation={[-1.02, -0.3, 0]} scale={0.94}>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.016]} material={M.gun} castShadow>
            <cylinderGeometry args={[0.118, 0.106, 0.034, 40]} />
          </mesh>
          <mesh material={M.chrome}>
            <torusGeometry args={[0.112, 0.01, 10, 48]} />
          </mesh>
          <mesh position={[0, 0, 0.004]} material={parts.screen}>
            <circleGeometry args={[0.105, 48]} />
          </mesh>
        </group>
      </Part>
      <Part off={[0, 1.5, 0]} order={0} name={{ zh: "花瓣 · 花尖泛蓝", en: "Petals · tipped in blue" }} tag="01" pin={[0.55, 1.75, 0.3]}>
        <group position={[0, R.hinge.y, 0]}>
          {parts.list.map((p, i) => (
            // The inner face looks at the axis, so opening tips each petal outwards.
            <group key={i} rotation={[0, p.angle, 0]}>
              <Part at={[0, p.inner ? 0.03 : 0, p.inner ? -0.1 : -R.hinge.r]} off={[0, p.inner ? 0.55 : 0, p.inner ? -0.1 : -0.5]} order={p.inner ? 0 : 1}>
                <group ref={(el) => void (petals.current[i] = el)}>
                  <mesh geometry={p.geo} material={parts.mat} castShadow />
                </group>
              </Part>
            </group>
          ))}
        </group>
      </Part>
    </Specimen>
  );
}

/* ---------------------------------------------------------------- Velcryn Lure */

export function VelcrynLure() {
  const spin = useRef<THREE.Group>(null);
  const pinion = useRef<THREE.Mesh>(null);
  const armRefs = useRef<(THREE.Group | null)[]>([]);
  const curlRefs = useRef<(THREE.Mesh | null)[]>([]);
  const made = useMemo(() => {
    const r = rng(77);
    const black = new THREE.Color("#0c0406");
    const red = new THREE.Color("#c30d12");
    const bright = new THREE.Color("#ff3a1c");
    const arms = Array.from({ length: 11 }, (_, i) => {
      const reach = 0.56 + r() * 0.16;
      const h = 0.44 + r() * 0.2;
      const side = (r() - 0.5) * 0.3;
      const tall = i % 3 === 0 ? 1.12 : 1;
      return {
        angle: (i / 11) * Math.PI * 2 + (r() - 0.5) * 0.22,
        spring: new Spring(0, 1.35 + r() * 0.7, 0.16),
        // Each arm grows along +X, then hooks back over the core.
        geo: ribbonTube(
          [V(0, 0, 0), V(0.13, 0.04, 0), V(reach * 0.62, 0.07, side * 0.2), V(reach * 0.93, h * 0.45, side * 0.55), V(reach * 0.94, h * 0.86 * tall, side * 0.85), V(reach * 0.76, h * 1.13 * tall, side), V(reach * 0.55, h * 1.12 * tall, side * 1.1)],
          (t) => {
            const flat = THREE.MathUtils.smoothstep(t, 0.3, 0.7);
            const tip = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (t - 0.88) / 0.12), 2)));
            return [(0.021 - flat * 0.004) * Math.max(0.12, tip), (0.022 + flat * 0.05) * Math.max(0.12, tip)];
          },
          (t) => (t < 0.4 ? black.clone().lerp(red, THREE.MathUtils.smoothstep(t, 0.16, 0.4)) : red.clone().lerp(bright, (t - 0.4) * 1.2)),
          56,
          16,
        ),
      };
    });
    const curls = Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2 + r() * 0.4;
      const turns = 1.3 + r() * 0.8;
      const out = 0.07 + r() * 0.07;
      const up = 0.17 + r() * 0.15;
      // A spring-shaped strand that tightens as it rises.
      const pts = Array.from({ length: 22 }, (_, k) => {
        const t = k / 21;
        const q = t * turns * Math.PI * 2;
        const w = 0.05 * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5) * (1 - t * 0.35);
        const rad = out * (0.4 + t * 0.9) + Math.cos(q) * w;
        const lat = Math.sin(q) * w;
        return V(Math.cos(a) * rad - Math.sin(a) * lat, 0.05 + t * up, Math.sin(a) * rad + Math.cos(a) * lat);
      });
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 70, 0.0105 * (0.7 + r() * 0.5), 8);
    });
    return {
      arms,
      curls,
      mat: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.04, iridescence: 0.5, iridescenceIOR: 1.8 }),
      gear: gearGeometry(0.24, 36, 0.03),
      pinion: gearGeometry(0.075, 11, 0.034, 0.02),
      // The motor's two leads drop through the foot to the board in the box.
      wires: [
        [V(0.12, 0.48, 0.012), V(0.2, 0.42, 0.07), V(0.21, 0.27, 0.11), V(0.15, 0.13, 0.13)],
        [V(-0.12, 0.48, 0.012), V(-0.2, 0.42, 0.07), V(-0.21, 0.27, 0.11), V(-0.15, 0.13, 0.13)],
      ],
    };
  }, []);

  useFrame(({ clock }, dt) => {
    const kait = getSim().nodes.F7OWER_kait;
    const t = clock.elapsedTime;
    if (spin.current) spin.current.rotation.y = kait.rotation;
    if (pinion.current) pinion.current.rotation.y = -kait.rotation * (36 / 11);
    const fling = Math.min(0.3, kait.velocity * kait.velocity * 0.03);
    made.arms.forEach((arm, i) => {
      const g = armRefs.current[i];
      if (!g) return;
      // Slow turns leave a wave running round the ring; fast ones throw the arms outwards.
      const wave = Math.sin(t * 0.8 - (i / 11) * Math.PI * 4) * 0.045 + breeze(t, 1.8 + Math.cos(arm.angle)) * 0.03;
      g.rotation.z = arm.spring.step(wave - fling, dt);
      g.rotation.y = -THREE.MathUtils.clamp(kait.velocity * 0.05, -0.2, 0.2);
    });
    curlRefs.current.forEach((c, i) => {
      if (c) c.scale.y = 1 + Math.sin(t * 1.4 + i * 1.7) * 0.05 + fling * 0.5;
    });
  });

  return (
    <Specimen id="velcryn" radius={0.98} boards={{ count: 1, tag: "04", side: "l", name: { zh: "ESP32 · 藏在木箱底座里", en: "ESP32 · hidden in the box base" } }}>
      <Hub scale={0.9} />
      <Wire pts={made.wires[0]} colour="red" phase={0.2} />
      <Wire pts={made.wires[1]} colour="black" phase={0.7} />
      <Part order={5} name={{ zh: "直流电机 · 六种动作", en: "DC motor · six motions" }} tag="03" pin={[0.14, 0.34, 0.06]}>
        <mesh position={[0, 0.32, 0]} material={M.steel} castShadow>
          <cylinderGeometry args={[0.13, 0.13, 0.36, 40]} />
        </mesh>
        <mesh position={[0, 0.2, 0]} material={M.gun}>
          <cylinderGeometry args={[0.134, 0.134, 0.1, 40]} />
        </mesh>
        <mesh position={[0, 0.505, 0]} material={M.chrome}>
          <cylinderGeometry args={[0.07, 0.125, 0.02, 40]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.12, 0.48, 0]} material={M.copper}>
            <boxGeometry args={[0.03, 0.05, 0.012]} />
          </mesh>
        ))}
        <mesh position={[0, 0.56, 0]} material={M.chrome}>
          <cylinderGeometry args={[0.016, 0.016, 0.12, 14]} />
        </mesh>
      </Part>
      <Part off={[0.34, 0.32, 0]} order={4}>
        <mesh ref={pinion} geometry={made.pinion} position={[0.305, 0.56, 0]} material={M.gold} castShadow />
        <mesh position={[0.305, 0.52, 0]} material={M.gun}>
          <cylinderGeometry args={[0.012, 0.012, 0.1, 10]} />
        </mesh>
      </Part>
      <group ref={spin} position={[0, 0.56, 0]}>
        <Part off={[0, 0.36, 0]} order={4}>
          <mesh geometry={made.gear} material={M.chrome} castShadow />
        </Part>
        <Part off={[0, 0.82, 0]} order={3}>
          <mesh position={[0, 0.05, 0]} scale={[1, 0.6, 1]} material={M.gun} castShadow>
            <sphereGeometry args={[0.16, 36, 20]} />
          </mesh>
          <mesh position={[0, 0.035, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.chrome}>
            <torusGeometry args={[0.158, 0.008, 8, 56]} />
          </mesh>
        </Part>
        <Part off={[0, 1.3, 0]} order={1} name={{ zh: "红色触须", en: "Red tendrils" }} tag="01" pin={[0, 0.66, 0]}>
          {made.arms.map((arm, i) => (
            <group key={i} rotation={[0, -arm.angle, 0]}>
              <Part at={[0.1, 0.04, 0]} off={[0.3, 0, 0]} order={1}>
                <group ref={(el) => void (armRefs.current[i] = el)}>
                  <mesh geometry={arm.geo} material={made.mat} castShadow receiveShadow />
                </group>
              </Part>
            </group>
          ))}
        </Part>
        <Part off={[0, 2.15, 0]} order={0} name={{ zh: "花心", en: "Core" }} tag="02" side="l" pin={[-0.16, 0.26, 0]}>
          <group position={[0, 0.06, 0]}>
            {made.curls.map((g, i) => (
              <mesh key={i} ref={(el) => void (curlRefs.current[i] = el)} geometry={g} material={i % 3 === 1 ? M.chrome : i % 3 ? M.gun : M.violet} castShadow />
            ))}
          </group>
        </Part>
      </group>
    </Specimen>
  );
}
