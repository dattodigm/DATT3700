"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { getSim } from "@/lib/garden/sim";
import { petalGeometry, ribbonTube } from "./geometry";
import { Board, gearGeometry, Hub, M, Neck, Part, pearl, Servo, SpecCtx, tint, Turntable, V, Wire, type WireColour } from "./kit";
import { breeze, Spring } from "./motion";
import { drawEye, rng } from "./textures";
import { PLACES, POSES, reached, view, type SpecId } from "./view";

const deg = THREE.MathUtils.degToRad;
type V3 = [number, number, number];

/** Places a specimen, grows it in the timeline and moves it aside while another one is on show. */
function Specimen({ id, stage, radius, children }: { id: SpecId; stage: number; radius: number; children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  const dir = useRef(id === "luminroot" ? -1 : 1);
  useFrame(() => {
    if (!g.current) return;
    const focus = (view.mix > 0.5 ? POSES[view.to] : POSES[view.from]) as { focus?: SpecId };
    if (focus.focus && focus.focus !== id) dir.current = PLACES[id][0] < PLACES[focus.focus][0] ? -1 : 1;
    const a = view.aside[id];
    g.current.position.x = PLACES[id][0] + dir.current * 11 * a * a;
    g.current.visible = a < 0.98;
    g.current.scale.setScalar(Math.max(0.001, reached(stage)));
  });
  return (
    <SpecCtx value={id}>
      <group ref={g} position={PLACES[id]}>
        <Turntable radius={radius} />
        {children}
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
}

/** flower1..flower4 of the face tracking node. The last one is the one taken apart. */
const BLOOMS: Bloom[] = [
  { id: 0, at: [-0.62, 2.3, -0.3], scale: 0.8, eye: false, wire: "blue", paint: [[0, "#ffffff"], [0.35, "#cfe0ff"], [0.75, "#3f6cf5"], [1, "#1a2fb0"]] },
  { id: 1, at: [0.66, 2.08, -0.36], scale: 0.84, eye: false, wire: "orange", paint: [[0, "#ffffff"], [0.3, "#fff1c4"], [0.7, "#ffb640"], [1, "#e0661a"]] },
  { id: 2, at: [-0.36, 1.42, 0.2], scale: 0.94, eye: true, wire: "white", paint: [[0, "#ffd9cf"], [0.18, "#ff5a3c"], [0.6, "#e01f2d"], [1, "#8e0c22"]] },
  { id: 3, at: [0.46, 1.26, 0.32], scale: 1, eye: true, wire: "lime", paint: [[0, "#ffffff"], [0.55, "#fff3f4"], [0.82, "#ffc3d2"], [1, "#f0668f"]] },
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

function SentivoraHead({ bloom, eyeTex }: { bloom: Bloom; eyeTex: THREE.Texture }) {
  const head = useRef<THREE.Group>(null);
  const pitch = useRef<THREE.Group>(null);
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
          open: 1.16 - inner * 0.14 + (r() - 0.5) * 0.16,
          lift: inner * 0.018,
          spring: new Spring(0, 2.3 + r() * 0.9, 0.24),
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
    const shiver = sim.reactor.current === "ALERT" ? 0.03 : 0;
    const mood = { BLOOM: 0.1, ALERT: -0.2, SOOTHE: 0.03, REST: -0.1 }[sim.reactor.current];
    parts.list.forEach((p, i) => {
      const g = petals.current[i];
      if (!g) return;
      // Petals trail the head as it swings, each at its own pace.
      const drag = -Math.cos(p.angle) * parts.pitch.v * 0.0011 - Math.sin(p.angle) * parts.yaw.v * 0.0011;
      const flex = p.spring.step(THREE.MathUtils.clamp(drag, -0.35, 0.35) + mood + breeze(t * 1.3 + i * 0.7, bloom.at[0]) * 0.03, dt);
      g.rotation.x = Math.PI / 2 - p.open - flex + Math.sin(t * 41 + i * 2.1) * shiver;
    });
  });

  return (
    <group position={bloom.at}>
      <Part off={[0.06 * x, -0.62 * x, 0]} order={5} name={x ? { zh: "水平舵机", en: "Pan servo" } : undefined} tag="04" pin={[0.12, -0.36, -0.2]}>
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
        <Part off={[0, 0.62 * x, 0]} order={3} name={x ? { zh: "俯仰舵机", en: "Tilt servo" } : undefined} tag="03" pin={[-0.2, -0.05, -0.2]}>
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
            <Part off={[0, 0, 0.4 * x]} order={1} name={x ? { zh: "树脂花瓣", en: "Resin petals" } : undefined} tag="02" pin={[0.24, 0.42, 0.05]}>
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
                <Part off={[0, 0, 0.78 * x]} order={0.6}>
                  <mesh position={[0, 0, 0.1]} rotation={[Math.PI / 2, 0, 0]} material={M.black}>
                    <cylinderGeometry args={[0.116, 0.112, 0.05, 48]} />
                  </mesh>
                  <mesh position={[0, 0, 0.125]} material={M.chrome}>
                    <torusGeometry args={[0.112, 0.009, 10, 56]} />
                  </mesh>
                  <mesh geometry={boltRing()} position={[0, 0, 0.074]} scale={1.22} material={M.chrome} />
                </Part>
                <Part off={[0, 0, 1.12 * x]} order={0.3} name={x ? { zh: "圆形屏幕", en: "Round display" } : undefined} tag="01" pin={[0.1, 0.04, 0.13]}>
                  <mesh position={[0, 0, 0.127]}>
                    <circleGeometry args={[0.106, 56]} />
                    <meshBasicMaterial map={eyeTex} toneMapped={false} />
                  </mesh>
                  <mesh position={[0, 0, 0.12]} rotation={[Math.PI / 2, 0, 0]} material={M.pcb}>
                    <cylinderGeometry args={[0.108, 0.108, 0.01, 40]} />
                  </mesh>
                </Part>
                {/* Cover glass, so the display catches the light */}
                <Part off={[0, 0, 1.42 * x]}>
                  <mesh position={[0, 0, 0.115]} scale={[1, 1, 0.34]} material={M.glass}>
                    <sphereGeometry args={[0.107, 40, 14, 0, Math.PI * 2, 0, Math.PI]} />
                  </mesh>
                </Part>
              </>
            ) : (
              <Stamens seed={bloom.id} />
            )}
          </group>
        </group>
      </group>
    </group>
  );
}

/** Fibre stamens with lit tips, in place of pollen. */
function Stamens({ seed }: { seed: number }) {
  const { stalks, tips } = useMemo(() => {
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
    return { stalks: mergeGeometries(stalks)!, tips: mergeGeometries(tips)! };
  }, [seed]);
  return (
    <group position={[0, 0, 0.05]}>
      <mesh scale={[1, 1, 0.5]} material={M.chrome}>
        <sphereGeometry args={[0.08, 28, 16]} />
      </mesh>
      <mesh geometry={stalks} material={M.steel} />
      <mesh geometry={tips}>
        <meshStandardMaterial color="#fff6d0" emissive="#ffd24a" emissiveIntensity={1.6} />
      </mesh>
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
    for (const b of BLOOMS) {
      const dx = tmp.p.x - b.at[0] - PLACES.sentivora[0];
      const dy = tmp.p.y - b.at[1];
      const dz = tmp.p.z - b.at[2] - PLACES.sentivora[2];
      const yaw = THREE.MathUtils.radToDeg(Math.atan2(dx, Math.max(0.4, dz)));
      const elev = THREE.MathUtils.radToDeg(Math.atan2(dy, Math.hypot(dx, dz)));
      node.setTarget(b.id, 90 + yaw, 130 - (elev - 10) / 0.9);
    }
  });
  return null;
}

/** Sylvie's motors turn these in the twin. Their cores take the node's LED colour. */
function PomPom({ index, at, scale }: { index: number; at: V3; scale: number }) {
  const spin = useRef<THREE.Group>(null);
  const root = useRef<THREE.Group>(null);
  const core = useRef<THREE.MeshStandardMaterial>(null);
  const cone = useMemo(() => {
    const g = new THREE.ConeGeometry(0.014, 0.2, 5);
    g.translate(0, 0.1, 0);
    return g;
  }, []);
  const place = (im: THREE.InstancedMesh | null) => {
    if (!im || im.userData.ready) return;
    im.userData.ready = true;
    const o = new THREE.Object3D();
    const up = V(0, 1, 0);
    const d = new THREE.Vector3();
    const r = rng(5 + index);
    for (let i = 0; i < 360; i++) {
      const y = 1 - (i / 359) * 2;
      const q = Math.sqrt(1 - y * y);
      d.set(Math.cos(i * 2.39996) * q, y, Math.sin(i * 2.39996) * q);
      o.quaternion.setFromUnitVectors(up, d);
      o.scale.setScalar(0.8 + r() * 0.45);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
  };
  const neck = useMemo(() => [V(at[0] * 0.42, 0.13, at[2] * 0.5), V(at[0] * 0.75, at[1] * 0.5, at[2] * 1.1), V(at[0], at[1] - 0.12, at[2])], [at]);
  useFrame(() => {
    const s = getSim().nodes.F7OWER_00;
    if (spin.current) spin.current.rotation.y = s.rotation[index % 2];
    root.current?.scale.setScalar(Math.max(0.001, reached(7)));
    const [r, g, b] = s.led[index % 2];
    core.current?.emissive.setRGB(r / 255, g / 255, b / 255);
  });
  return (
    <group ref={root}>
      <Neck pts={neck} radius={0.012} every={0.03} />
      <group ref={spin} position={at} scale={scale}>
        <mesh>
          <sphereGeometry args={[0.07, 20, 14]} />
          <meshStandardMaterial ref={core} color="#1a1d22" metalness={0.6} roughness={0.3} emissiveIntensity={2.2} />
        </mesh>
        <instancedMesh ref={place} args={[cone, M.chrome, 360]} castShadow />
      </group>
    </group>
  );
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
      <Part at={[0, 0.3, 0.37]} off={[0.5, -0.02, 1.0]} order={6} name={{ zh: "ESP32 · 八个舵机", en: "ESP32 · eight servos" }} tag="05" pin={[0.14, 0.05, 0]}>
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
      <PomPom index={0} at={[-1.02, 0.86, -0.1]} scale={0.62} />
      <PomPom index={1} at={[1.0, 0.62, -0.42]} scale={0.46} />
    </Specimen>
  );
}

/* ---------------------------------------------------------------- Luminroot Veil */

const CUP = [[0.04, -0.14], [0.1, -0.12], [0.17, -0.06], [0.205, 0.02], [0.2, 0.08], [0.17, 0.11], [0.13, 0.1]].map(([x, y]) => new THREE.Vector2(x, y));
const LOTUS: [number, string][] = [[0, "#5560e8"], [0.12, "#c9d0ff"], [0.3, "#ffffff"], [0.8, "#ffffff"], [0.93, "#a9c8ff"], [1, "#2f5cf0"]];

export function LuminrootVeil() {
  const petals = useRef<(THREE.Group | null)[]>([]);
  const spider = useRef<THREE.Group>(null);
  const horn = useRef<THREE.Group>(null);
  const lamp = useRef<THREE.PointLight>(null);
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
        // The petals share one servo through a linkage, so they never arrive together.
        spring: new Spring(0.82, 1.25 - ((i * 2) % 5) * 0.13, 0.42),
        lift: ((i * 2) % 5) * 0.8,
      }));
    const fibres: THREE.BufferGeometry[] = [];
    const tips: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 46; i++) {
      const a = i * 2.39996;
      const rad = Math.sqrt(i / 46) * 0.13;
      const h = 0.2 + r() * 0.22 - rad * 0.6;
      const end = V(Math.cos(a) * rad * 1.9, h, Math.sin(a) * rad * 1.9);
      fibres.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(Math.cos(a) * rad * 0.6, 0, Math.sin(a) * rad * 0.6), V(Math.cos(a) * rad, h * 0.7, Math.sin(a) * rad), end), 8, 0.0032, 5));
      const tip = new THREE.SphereGeometry(0.0085, 8, 6);
      tip.translate(end.x, end.y, end.z);
      tips.push(tip);
    }
    const arms = mergeGeometries(
      Array.from({ length: 5 }, (_, i) => {
        const g = new THREE.CylinderGeometry(0.008, 0.008, 0.26, 8);
        g.rotateZ(Math.PI / 2);
        g.translate(0.13, 0, 0);
        g.rotateY((i / 5) * Math.PI * 2);
        return g;
      }),
    )!;
    return {
      list: [...whorl(5, false), ...whorl(5, true)],
      mat: pearl("#5a78ff"),
      fibres: mergeGeometries(fibres)!,
      tips: mergeGeometries(tips)!,
      tipMat: new THREE.MeshStandardMaterial({ color: "#eaf0ff", emissive: "#9fb4ff", emissiveIntensity: 2 }),
      arms,
      column: [V(0, 0.13, 0), V(0.05, 0.36, 0.02), V(-0.03, 0.6, -0.01), V(0, 0.8, 0)],
      wires: [
        [V(0.12, 0.26, 0.36), V(0.2, 0.34, 0.16), V(0.12, 0.6, 0.08), V(0.1, 0.86, 0.07)],
        [V(-0.1, 0.26, 0.36), V(-0.2, 0.42, 0.12), V(-0.09, 0.7, -0.08), V(-0.05, 1.02, -0.07), V(0, 1.2, 0)],
      ],
    };
  }, []);

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const o = getSim().nodes.sue_1.openness;
    let sum = 0;
    parts.list.forEach((p, i) => {
      const own = p.spring.step(o, dt);
      sum += own / parts.list.length;
      const g = petals.current[i];
      // Closed petals meet at the tip; a breath keeps the open flower alive.
      if (g) g.rotation.x = -deg(4 + own * (p.inner ? 40 : 62 + p.lift * 2) + breeze(t * 1.2 + i, -1.3) * 2 * own);
    });
    if (spider.current) spider.current.position.y = sum * 0.07;
    if (horn.current) horn.current.rotation.z = (sum - 0.5) * 1.5;
    // "Glows softly in darkness", and goes dark when it seals shut.
    const glow = sum * (0.85 + Math.sin(t * 1.1) * 0.15);
    parts.mat.emissiveIntensity = 0.03 + glow * 0.14;
    parts.tipMat.emissiveIntensity = 0.3 + glow * 3;
    if (lamp.current) lamp.current.intensity = glow * 1.1;
  });

  return (
    <Specimen id="luminroot" stage={4} radius={0.92}>
      <Hub scale={0.84} />
      <Neck pts={parts.column} radius={0.034} every={0.045} />
      <Part at={[0, 0.3, 0.34]} off={[0.3, -0.04, 1.05]} order={6} name={{ zh: "ESP32 · /state", en: "ESP32 · /state" }} tag="04" pin={[0.14, 0.05, 0]}>
        <Board rotation={[-0.5, 0, Math.PI / 2]} scale={0.74} />
      </Part>
      <Wire pts={parts.wires[0]} colour="lime" phase={0.1} />
      <Wire pts={parts.wires[1]} colour="white" phase={0.6} />
      <Part order={5} name={{ zh: "舵机 · 每步一度", en: "Servo · one degree a step" }} tag="03" pin={[0.14, 0.9, 0.06]}>
        <mesh position={[0, 0.8, 0]} material={M.chrome} castShadow>
          <boxGeometry args={[0.36, 0.014, 0.16]} />
        </mesh>
        <Servo position={[0.055, 0.91, 0]} />
        <group ref={horn} position={[0, 1.075, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={M.paper}>
            <capsuleGeometry args={[0.016, 0.16, 4, 10]} />
          </mesh>
        </group>
      </Part>
      <Part off={[0, 0.34, 0]} order={4} name={{ zh: "连杆", en: "Linkage" }} tag="02" side="l" pin={[-0.27, 1.14, 0]}>
        <group ref={spider}>
          <mesh position={[0, 1.14, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.chrome} castShadow>
            <torusGeometry args={[0.26, 0.011, 10, 64]} />
          </mesh>
          <mesh geometry={parts.arms} position={[0, 1.14, 0]} material={M.steel} />
          <mesh position={[0, 1.1, 0]} material={M.steel}>
            <cylinderGeometry args={[0.012, 0.012, 0.14, 10]} />
          </mesh>
          <mesh position={[0, 1.14, 0]} material={M.chrome}>
            <sphereGeometry args={[0.03, 16, 12]} />
          </mesh>
        </group>
      </Part>
      <Part off={[0, 0.72, 0]} order={3}>
        <mesh position={[0, 1.3, 0]} castShadow material={M.chrome}>
          <latheGeometry args={[CUP, 48]} />
        </mesh>
        <mesh geometry={boltRing()} position={[0, 1.39, 0]} rotation={[Math.PI / 2, 0, 0]} scale={1.95} material={M.gun} />
      </Part>
      <Part off={[0, 1.2, 0]} order={2}>
        <group position={[0, 1.38, 0]}>
          <mesh material={M.gun}>
            <cylinderGeometry args={[0.15, 0.09, 0.08, 40]} />
          </mesh>
          <mesh geometry={parts.fibres} position={[0, 0.04, 0]} material={M.steel} />
          <mesh geometry={parts.tips} position={[0, 0.04, 0]} material={parts.tipMat} />
          <pointLight ref={lamp} position={[0, 0.3, 0]} color="#9fb4ff" distance={2.6} />
        </group>
      </Part>
      <Part off={[0, 1.75, 0]} order={0} name={{ zh: "花瓣 · 花尖泛蓝", en: "Petals · tipped in blue" }} tag="01" pin={[0.55, 1.75, 0.3]}>
        <group position={[0, 1.34, 0]}>
          {parts.list.map((p, i) => (
            // The inner face looks at the axis, so opening tips each petal outwards.
            <group key={i} rotation={[0, p.angle, 0]}>
              <Part at={[0, p.inner ? 0.03 : 0, p.inner ? -0.1 : -0.15]} off={[0, p.inner ? 0.55 : 0, p.inner ? -0.1 : -0.5]} order={p.inner ? 0 : 1}>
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
      <Wire pts={made.wires[0]} colour="orange" phase={0.2} />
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
              <mesh key={i} ref={(el) => void (curlRefs.current[i] = el)} geometry={g} material={i % 3 ? M.chrome : M.copper} castShadow />
            ))}
          </group>
        </Part>
      </group>
    </Specimen>
  );
}
