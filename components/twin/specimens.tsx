"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { getSim } from "@/lib/garden/sim";
import { petalGeometry, ribbonTube } from "./geometry";
import { MossCap, Plinth } from "./dress";
import { between, Board, GearMotor, gearGeometry, Hub, M, Neck, Part, pearl, rod, Servo, SpecCtx, tint, Turntable, V, Wire, type WireColour } from "./kit";
import { breeze, Spring } from "./motion";
import { drawEye, rng } from "./textures";
import { drawLotusEye } from "@/lib/garden/lotus-eye";
import { BOXES, PLACES, POSES, reached, risen, view, type Pose, type SpecId } from "./view";

const deg = THREE.MathUtils.degToRad;
type V3 = [number, number, number];

/** Moss is the heaviest thing in the scene, so phones get a thinner layer. */
let mossDensity = 1;
export const setMossDensity = (d: number) => void (mossDensity = d);

/** Places a specimen, grows it in the timeline, moves it aside while another one is on show and lifts it onto its plinth. */
function Specimen({ id, stage, radius, children }: { id: SpecId; stage: number; radius: number; children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  const lift = useRef<THREE.Group>(null);
  const dir = useRef(id === "luminroot" ? -1 : 1);
  useFrame(() => {
    if (!g.current || !lift.current) return;
    const focus: Pose = view.mix > 0.5 ? POSES[view.to] : POSES[view.from];
    if (focus.focus && focus.focus !== id) dir.current = PLACES[id][0] < PLACES[focus.focus][0] ? -1 : 1;
    const a = view.aside[id];
    g.current.position.x = PLACES[id][0] + dir.current * 11 * a * a;
    g.current.visible = a < 0.98;
    g.current.scale.setScalar(Math.max(0.001, reached(stage)));
    lift.current.position.y = BOXES[id].h * risen();
  });
  return (
    <SpecCtx value={id}>
      <group ref={g} position={PLACES[id]}>
        <Turntable radius={radius} />
        <Plinth id={id} />
        <group ref={lift}>
          {children}
          <MossCap id={id} density={mossDensity} />
        </group>
      </group>
    </SpecCtx>
  );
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
  wire: WireColour;
  /** The Sylvie board and motor channel that opens and closes this flower. */
  drive: ["F7OWER_00" | "F7OWER_01", 0 | 1];
}

/** flower1..flower4 of the face tracking node. The last one is the one taken apart. */
const BLOOMS: Bloom[] = [
  { id: 0, at: [-0.62, 2.3, -0.3], scale: 0.8, eye: false, wire: "white", drive: ["F7OWER_00", 0], paint: [[0, "#ffffff"], [0.35, "#cfe0ff"], [0.75, "#3f6cf5"], [1, "#1a2fb0"]] },
  { id: 1, at: [0.66, 2.08, -0.36], scale: 0.84, eye: false, wire: "yellow", drive: ["F7OWER_00", 1], paint: [[0, "#ffffff"], [0.3, "#fff1c4"], [0.7, "#ffb640"], [1, "#e0661a"]] },
  { id: 2, at: [-0.36, 1.42, 0.2], scale: 0.94, eye: true, wire: "red", drive: ["F7OWER_01", 0], paint: [[0, "#ffd9cf"], [0.18, "#ff5a3c"], [0.6, "#e01f2d"], [1, "#8e0c22"]] },
  { id: 3, at: [0.46, 1.26, 0.32], scale: 1, eye: true, wire: "green", drive: ["F7OWER_01", 1], paint: [[0, "#ffffff"], [0.55, "#fff3f4"], [0.82, "#ffc3d2"], [1, "#f0668f"]] },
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

/** The gear pair behind every Sentivora flower: a small pinion on the motor turns the ring that works the petals. */
const RING = { r: 0.126, teeth: 34 };
const PINION = { r: 0.034, teeth: 9 };
const MOTOR_AT = -Math.PI / 3;
let ringGeo: THREE.BufferGeometry | null = null;
let pinionGeo: THREE.BufferGeometry | null = null;

function SentivoraHead({ bloom, eyeTex }: { bloom: Bloom; eyeTex: THREE.Texture }) {
  const head = useRef<THREE.Group>(null);
  const pitch = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const pinion = useRef<THREE.Mesh>(null);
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
    // The DC motor of a Sylvie board opens and closes the flower through the gear pair.
    const open = THREE.MathUtils.lerp(sim.nodes[bloom.drive[0]].open[bloom.drive[1]], 0.9, still);
    if (ring.current) ring.current.rotation.y = open * 1.9;
    if (pinion.current) pinion.current.rotation.y = -open * 1.9 * (RING.teeth / PINION.teeth);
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

  const mx = Math.cos(MOTOR_AT) * (RING.r + PINION.r - 0.012);
  const my = Math.sin(MOTOR_AT) * (RING.r + PINION.r - 0.012);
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
            <Part off={[0.07 * x, -0.1 * x, 0.24 * x]} order={2.4} name={x ? { zh: "直流电机 · 齿轮开合", en: "DC motor · gears open the petals" } : undefined} tag="03" pin={[mx + 0.05, my - 0.02, -0.06]}>
              <GearMotor position={[mx, my, -0.03]} />
              <group position={[mx, my, 0.014]} rotation={[Math.PI / 2, 0, 0]}>
                <mesh ref={pinion} geometry={(pinionGeo ??= gearGeometry(PINION.r, PINION.teeth, 0.022, 0.008))} material={M.steel} castShadow />
              </group>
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
                    <meshBasicMaterial map={eyeTex} toneMapped={false} />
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

/** Fibre stamens with lit tips, in place of pollen. They take the colour of the Sylvie board's LED when it is on. */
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
    const [r, g, b] = getSim().nodes[drive[0]].led[drive[1]];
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
    const up = BOXES.sentivora.h * risen();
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

export function SentivoraBloom() {
  const eyeTex = useEyeTexture();
  const necks = useMemo(
    () =>
      BLOOMS.map((b) => {
        const pts = [V(b.at[0] * 0.42, 0.13, b.at[2] * 0.4 - 0.1), V(b.at[0] * 0.5, b.at[1] * 0.42, b.at[2] - 0.62), V(b.at[0], b.at[1] - 0.78, b.at[2] - 0.34), V(b.at[0], b.at[1] - 0.47, b.at[2] - 0.2)];
        const curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.5);
        // A cable winds loosely up each arm from the board.
        const wire = [V(0.08 - b.id * 0.05, 0.2, 0.36), ...Array.from({ length: 9 }, (_, i) => curve.getPointAt(0.06 + i * 0.115).add(V(Math.cos(i * 2.2 + b.id) * 0.045, 0, Math.sin(i * 2.2 + b.id) * 0.045))), V(b.at[0] + 0.1, b.at[1] - 0.42, b.at[2] - 0.14)];
        const slack = [V(b.at[0] - 0.24, b.at[1] - 0.1, b.at[2] - 0.26), V(b.at[0] - 0.3, b.at[1] - 0.4, b.at[2] - 0.3), V(b.at[0] - 0.14, b.at[1] - 0.62, b.at[2] - 0.34), V(b.at[0] - 0.02, b.at[1] - 0.56, b.at[2] - 0.3)];
        return { pts, wire, slack };
      }),
    [],
  );
  return (
    <Specimen id="sentivora" stage={1} radius={1.02}>
      <Tracker />
      <Hub />
      <Part at={[0, 0.3, 0.37]} off={[0.5, -0.02, 1.0]} order={6} name={{ zh: "ESP32 · 舵机与电机各有节点", en: "ESP32 · servo and motor nodes" }} tag="06" pin={[0.14, 0.05, 0]}>
        <Board rotation={[-0.5, 0, Math.PI / 2]} scale={0.8} />
      </Part>
      {BLOOMS.map((b, i) => (
        <group key={b.id}>
          <Neck pts={necks[i].pts} />
          <Wire pts={necks[i].wire} colour={b.wire} phase={i * 0.23} />
          <Wire pts={necks[i].slack} colour="black" radius={0.006} phase={i * 0.4 + 0.5} />
          <SentivoraHead bloom={b} eyeTex={eyeTex} />
        </group>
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
  eye: [0, 1.74, 0.02] as V3,
};

/** The round GC9A01 in the heart of the lotus. Only the patch around the eye is redrawn, as in the firmware. */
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
      wires: [
        [V(-0.2, 0.3, 0.2), V(0.02, 0.2, 0.3), V(0.3, 0.26, 0.12), V(0.34, 0.4, -0.1), V(0.3, 0.5, -0.16)],
        [V(-0.3, 0.3, 0.16), V(-0.2, 0.5, -0.02), V(-0.06, 0.8, -0.05), V(-0.035, 1.1, -0.03), V(-0.03, 1.5, -0.03), V(-0.02, 1.7, -0.04)],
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
    if (lamp.current) lamp.current.intensity = glow * 0.8;
  });

  const R = LOTUS_RIG;
  const rodLength = R.runner - R.pivot.y;
  return (
    <Specimen id="luminroot" stage={4} radius={0.92}>
      <Hub scale={0.84} />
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
      <Part at={[-0.25, 0.32, 0.18]} off={[-0.28, -0.06, 0.95]} order={6} name={{ zh: "ESP32 · 舵机和屏幕共用", en: "ESP32 · servo and display" }} tag="05" side="l" pin={[-0.14, 0.05, 0]}>
        <Board rotation={[-0.45, 0.5, Math.PI / 2]} scale={0.74} />
      </Part>
      <Wire pts={parts.wires[0]} colour="yellow" phase={0.1} />
      <Wire pts={parts.wires[1]} colour="white" phase={0.6} />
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
      <Part off={[0, 1.02, 0.55]} order={2} name={{ zh: "圆形屏幕 · GC9A01，只重画眼睛那一块", en: "Round display · GC9A01, only the eye is redrawn" }} tag="02" pin={[0.13, 1.76, 0.06]}>
        <mesh position={[0, 1.46, 0]} material={M.gun}>
          <cylinderGeometry args={[0.02, 0.03, 0.52, 16]} />
        </mesh>
        <group position={R.eye} rotation={[-0.62, 0, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.016]} material={M.gun} castShadow>
            <cylinderGeometry args={[0.118, 0.106, 0.034, 40]} />
          </mesh>
          <mesh material={M.chrome}>
            <torusGeometry args={[0.112, 0.01, 10, 48]} />
          </mesh>
          <mesh position={[0, 0, 0.004]} material={parts.screen}>
            <circleGeometry args={[0.105, 48]} />
          </mesh>
          <pointLight ref={lamp} position={[0, 0, 0.3]} color="#9fc4ff" distance={2.2} />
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
      wires: [
        [V(0.1, 0.24, 0.34), V(0.26, 0.3, 0.2), V(0.24, 0.4, 0.04), V(0.13, 0.48, 0.02)],
        [V(-0.08, 0.24, 0.34), V(-0.24, 0.32, 0.18), V(-0.2, 0.44, 0.02), V(-0.11, 0.5, -0.02)],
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
    <Specimen id="velcryn" stage={2} radius={0.98}>
      <Hub scale={0.9} />
      <Part at={[0, 0.3, 0.38]} off={[-0.35, -0.04, 1.0]} order={6} name={{ zh: "ESP32 · /motion /motor", en: "ESP32 · /motion /motor" }} tag="04" side="l" pin={[-0.14, 0.05, 0]}>
        <Board rotation={[-0.5, 0, Math.PI / 2]} scale={0.74} />
      </Part>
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
