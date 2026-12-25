"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { getSim } from "@/lib/garden/sim";
import { RoundedBox } from "@react-three/drei";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { petalGeometry, ribbonTube } from "./geometry";
import { BRASS, translucent } from "./materials";
import { breeze, Spring, Stem } from "./motion";
import { drawEye, petalBump, petalTexture, rng, type PetalPaint } from "./textures";
import { reached } from "./view";

const deg = THREE.MathUtils.degToRad;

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
  paint: PetalPaint;
  at: [number, number, number];
  scale: number;
  eye: boolean;
  lean: number;
}

/** flower1..flower4 of the face tracking node. Positions follow the exhibition photos. */
const BLOOMS: Bloom[] = [
  { id: 0, paint: "blue", at: [-0.24, 3.56, -0.55], scale: 0.86, eye: false, lean: -0.1 },
  { id: 1, paint: "gold", at: [1.02, 3.5, -0.5], scale: 0.9, eye: false, lean: 0.1 },
  { id: 2, paint: "red", at: [0.0, 3.0, 0.12], scale: 0.95, eye: true, lean: -0.05 },
  { id: 3, paint: "pink", at: [0.84, 3.02, 0.2], scale: 1.02, eye: true, lean: 0.06 },
];

function SentivoraFlower({ bloom, eyeTex }: { bloom: Bloom; eyeTex: THREE.Texture }) {
  const head = useRef<THREE.Group>(null);
  const pitch = useRef<THREE.Group>(null);
  const petals = useRef<(THREE.Group | null)[]>([]);
  const leaves = useRef<(THREE.Mesh | null)[]>([]);
  const root = useRef<THREE.Group>(null);
  const lens = useRef<THREE.Mesh>(null);
  const parts = useMemo(() => {
    const mat = translucent(
      new THREE.MeshPhysicalMaterial({
        map: petalTexture(bloom.paint, bloom.id + 3),
        bumpMap: petalBump(),
        bumpScale: 1.4,
        roughness: 0.38,
        clearcoat: 1,
        clearcoatRoughness: 0.07,
      }),
      bloom.paint === "pink" ? 0.45 : 0.8,
    );
    const r = rng(bloom.id * 31 + 7);
    const list = Array.from({ length: 6 }, (_, i) => {
      const inner = i % 2;
      return {
        geo: petalGeometry({
          length: 0.5 + r() * 0.08 - inner * 0.03,
          width: (bloom.paint === "red" ? 0.29 : 0.235) + r() * 0.03,
          belly: 0.58,
          curl: -0.5 + r() * 0.35,
          tip: 0.25 + r() * 0.75,
          cup: 0.42,
          fold: 0.09,
          ruffle: 0.42,
          claw: 0.26,
          thickness: 0.012,
          seed: bloom.id * 10 + i,
        }),
        angle: (i / 6) * Math.PI * 2 + (r() - 0.5) * 0.16,
        open: 1.16 - inner * 0.14 + (r() - 0.5) * 0.18,
        lift: inner * 0.018,
        spring: new Spring(0, 2.3 + r() * 0.9, 0.24),
      };
    });
    return { mat, list, sepal: petalGeometry({ length: 0.2, width: 0.12, belly: 0.4, curl: -0.6, cup: 0.4, thickness: 0.008, detail: 0.4 }) };
  }, [bloom]);
  const body = useMemo(() => {
    const top = new THREE.Vector3(...bloom.at);
    return {
      stem: new Stem(0.032, 0.021),
      top,
      // Roots gather towards the middle of the mound.
      foot: new THREE.Vector3(0.38 + (bloom.at[0] - 0.38) * 0.62, 2.5, bloom.at[2] * 0.5 - 0.22),
      bend: new THREE.Vector3(),
      now: new THREE.Vector3(),
      x: new Spring(0, 0.75, 0.22),
      z: new Spring(0, 0.62, 0.22),
      yaw: new Spring(0, 1.9 - bloom.id * 0.14, 0.52),
      pitch: new Spring(-10, 1.7 - bloom.id * 0.1, 0.5),
      roll: new Spring(0, 0.9, 0.3),
    };
  }, [bloom]);

  useFrame(({ clock }, dt) => {
    const sim = getSim();
    const n = sim.nodes.face_track_1;
    if (!head.current || !pitch.current || !root.current) return;
    const t = clock.elapsedTime;
    const air = breeze(t, bloom.at[0], bloom.at[2]);
    // The servo gives the angle; the stem gives it weight.
    const yaw = body.yaw.step(n.pan[bloom.id] - 90, dt);
    const tilt = body.pitch.step((n.tilt[bloom.id] - 130) * 0.9 - 10, dt);
    const x = body.x.step(air * 0.035 + yaw * 0.0011, dt);
    const z = body.z.step(air * 0.018 - tilt * 0.0008, dt);
    body.now.copy(body.top);
    body.now.x += x;
    body.now.z += z;
    body.now.y -= (x * x + z * z) * 1.2;
    body.bend.lerpVectors(body.foot, body.now, 0.5);
    body.bend.x += (body.top.x - body.foot.x) * 0.45 + bloom.lean - x * 0.5;
    body.bend.z -= 0.16;
    body.stem.update(body.foot, body.bend, body.now);
    head.current.position.copy(body.now);
    head.current.rotation.set(0, deg(yaw), body.roll.step(-x * 1.4 - body.yaw.v * 0.0006, dt));
    pitch.current.rotation.x = deg(tilt);

    const shiver = sim.reactor.current === "ALERT" ? 0.03 : 0;
    const mood = { BLOOM: 0.1, ALERT: -0.2, SOOTHE: 0.03, REST: -0.1 }[sim.reactor.current];
    parts.list.forEach((p, i) => {
      const g = petals.current[i];
      if (!g) return;
      // Petals trail the head as it swings, each at its own pace.
      const drag = -Math.cos(p.angle) * body.pitch.v * 0.0011 - Math.sin(p.angle) * body.yaw.v * 0.0011;
      const flex = p.spring.step(THREE.MathUtils.clamp(drag, -0.35, 0.35) + mood + breeze(t * 1.3 + i * 0.7, bloom.at[0]) * 0.035, dt);
      g.rotation.x = Math.PI / 2 - p.open - flex + Math.sin(t * 41 + i * 2.1) * shiver;
    });
    leaves.current.forEach((l, i) => {
      if (!l) return;
      body.stem.at(0.38 + i * 0.2, body.foot, body.bend, body.now, l.position);
      l.rotation.set(0.95 + air * 0.12, (i ? 1.9 : -1.3) + bloom.id, 0, "YXZ");
    });
    root.current.scale.setScalar(Math.max(0.001, reached(1)));
    if (lens.current) lens.current.visible = reached(6) > 0.5;
  });

  return (
    <group position={[0.38, 2.5, -0.25]}>
      <group ref={root}>
        <group position={[-0.38, -2.5, 0.25]}>
          <mesh geometry={body.stem.geometry} castShadow frustumCulled={false}>
            <meshStandardMaterial color="#6f9440" roughness={0.55} />
          </mesh>
          {[0, 1].map((i) => (
            <mesh key={i} ref={(el) => void (leaves.current[i] = el)} geometry={stemLeaf()} scale={0.3 - i * 0.06} castShadow>
              <meshStandardMaterial color="#7fa845" roughness={0.5} />
            </mesh>
          ))}
          <group ref={head}>
            {/* Pan servo in a brass cradle */}
            <RoundedBox args={[0.1, 0.085, 0.15]} radius={0.014} position={[0, -0.05, -0.07]} castShadow>
              <meshStandardMaterial color="#22302c" roughness={0.4} />
            </RoundedBox>
            <mesh position={[0, -0.05, -0.02]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.07, 0.009, 8, 28, Math.PI * 1.25]} />
              <meshStandardMaterial {...BRASS} />
            </mesh>
            <group ref={pitch} scale={bloom.scale}>
              <mesh position={[0, 0, 0.0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.108, 0.034, 0.13, 28]} />
                <meshPhysicalMaterial color="#e9ead6" roughness={0.35} clearcoat={1} />
              </mesh>
              {Array.from({ length: 6 }, (_, i) => (
                <group key={i} rotation={[0, 0, ((i + 0.5) / 6) * Math.PI * 2]}>
                  <mesh geometry={parts.sepal} position={[0, 0.06, 0.0]} rotation={[0.55, 0, 0]}>
                    <meshStandardMaterial color="#9dbb63" roughness={0.5} />
                  </mesh>
                </group>
              ))}
              <group position={[0, 0, 0.055]}>
                {parts.list.map((p, i) => (
                  <group key={i} rotation={[0, 0, p.angle]}>
                    <group ref={(el) => void (petals.current[i] = el)} position={[0, 0.07, p.lift]}>
                      <mesh geometry={p.geo} material={parts.mat} castShadow receiveShadow />
                    </group>
                  </group>
                ))}
              </group>
              {bloom.eye ? (
                <>
                  <mesh position={[0, 0, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.116, 0.112, 0.05, 40]} />
                    <meshStandardMaterial color="#0c1210" roughness={0.3} />
                  </mesh>
                  <mesh position={[0, 0, 0.125]}>
                    <torusGeometry args={[0.112, 0.0085, 10, 48]} />
                    <meshStandardMaterial {...BRASS} />
                  </mesh>
                  <mesh ref={lens} position={[0, 0, 0.127]}>
                    <circleGeometry args={[0.106, 48]} />
                    <meshBasicMaterial map={eyeTex} toneMapped={false} />
                  </mesh>
                  {/* Cover glass, so the display catches the light */}
                  <mesh position={[0, 0, 0.115]} scale={[1, 1, 0.34]}>
                    <sphereGeometry args={[0.107, 32, 12, 0, Math.PI * 2, 0, Math.PI]} />
                    <meshPhysicalMaterial color="#000000" roughness={0.04} transparent opacity={0.14} clearcoat={1} depthWrite={false} />
                  </mesh>
                </>
              ) : (
                <Stamens seed={bloom.id} color={bloom.paint === "blue" ? "#f2e6c0" : "#f0c25a"} />
              )}
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}

let leafGeo: THREE.BufferGeometry | null = null;
const stemLeaf = () => (leafGeo ??= petalGeometry({ length: 1, width: 0.42, belly: 0.42, curl: 0.9, cup: -0.3, fold: -0.09, claw: 0.08, thickness: 0.02, detail: 0.6 }));

function Stamens({ seed, color }: { seed: number; color: string }) {
  const { stalks, tips } = useMemo(() => {
    const r = rng(seed + 400);
    const stalks: THREE.BufferGeometry[] = [];
    const tips: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4;
      const rad = 0.012 + Math.sqrt(i / 17) * 0.06;
      const h = 0.1 + r() * 0.05;
      const end = new THREE.Vector3(Math.cos(a) * rad * 1.7, Math.sin(a) * rad * 1.7, h);
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(Math.cos(a) * rad * 0.7, Math.sin(a) * rad * 0.7, 0), new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad, h * 0.6), end);
      stalks.push(new THREE.TubeGeometry(curve, 6, 0.0045, 5));
      const tip = new THREE.SphereGeometry(0.0125, 8, 6);
      tip.translate(end.x, end.y, end.z);
      tips.push(tip);
    }
    return { stalks: mergeGeometries(stalks)!, tips: mergeGeometries(tips)! };
  }, [seed]);
  return (
    <group position={[0, 0, 0.06]}>
      <mesh scale={[1, 1, 0.5]}>
        <sphereGeometry args={[0.075, 20, 14]} />
        <meshPhysicalMaterial color="#efe9d2" roughness={0.4} clearcoat={0.8} />
      </mesh>
      <mesh geometry={stalks}>
        <meshStandardMaterial color="#f7f0da" roughness={0.6} />
      </mesh>
      <mesh geometry={tips} castShadow>
        <meshStandardMaterial color={color} roughness={0.6} />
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
      for (let i = 0; i < 4; i++) {
        const t = sim.now / 1000;
        node.setTarget(i, 90 + Math.sin(t * 0.35 + i * 1.7) * 14, 143 + Math.sin(t * 0.5 + i) * 4);
      }
      return;
    }
    tmp.p.set(sim.face.x * 2 - 1, 1 - sim.face.y * 2, 0.5).unproject(camera);
    tmp.d.copy(tmp.p).sub(camera.position).normalize();
    tmp.p.copy(camera.position).addScaledVector(tmp.d, Math.min(3.4, camera.position.z * 0.5));
    for (const b of BLOOMS) {
      const dx = tmp.p.x - b.at[0];
      const dy = tmp.p.y - b.at[1];
      const dz = tmp.p.z - b.at[2];
      const yaw = THREE.MathUtils.radToDeg(Math.atan2(dx, Math.max(0.4, dz)));
      const elev = THREE.MathUtils.radToDeg(Math.atan2(dy, Math.hypot(dx, dz)));
      node.setTarget(b.id, 90 + yaw, 130 - (elev - 10) / 0.9);
    }
  });
  return null;
}

export function SentivoraBloom() {
  const eyeTex = useEyeTexture();
  return (
    <>
      <Tracker />
      {BLOOMS.map((b) => (
        <SentivoraFlower key={b.id} bloom={b} eyeTex={eyeTex} />
      ))}
    </>
  );
}

export function LuminrootVeil() {
  const petals = useRef<(THREE.Group | null)[]>([]);
  const root = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const lamp = useRef<THREE.PointLight>(null);
  const parts = useMemo(() => {
    const map = petalTexture("lotus");
    const r = rng(23);
    return {
      list: Array.from({ length: 5 }, (_, i) => ({
        geo: petalGeometry({ length: 0.8 + r() * 0.05, width: 0.66, belly: 0.56, curl: 1.0, tip: -0.75 - r() * 0.3, cup: 0.6, fold: 0.05, ruffle: 0.12, round: 0.5, claw: 0.42, thickness: 0.016, seed: 60 + i }),
        // The petals share one servo through soft wire, so they never arrive together.
        spring: new Spring(0.82, 1.25 - ((i * 2) % 5) * 0.13, 0.42),
        lift: ((i * 2) % 5) * 0.8,
      })),
      mat: translucent(
        new THREE.MeshPhysicalMaterial({ map, bumpMap: petalBump(), bumpScale: 1, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.3, emissiveMap: map, emissive: new THREE.Color("#a49cff"), emissiveIntensity: 0.1 }),
        0.4,
      ),
      sepal: petalGeometry({ length: 0.3, width: 0.2, belly: 0.45, curl: 0.9, tip: -1.2, cup: 0.5, thickness: 0.014, detail: 0.5 }),
      pod: Array.from({ length: 13 }, (_, i) => [Math.cos(i * 2.4) * Math.sqrt(i / 13) * 0.115, Math.sin(i * 2.4) * Math.sqrt(i / 13) * 0.115] as const),
      stem: new Stem(0.075, 0.055),
      foot: new THREE.Vector3(0, -0.12, 0),
      bend: new THREE.Vector3(),
      top: new THREE.Vector3(),
      x: new Spring(0, 0.5, 0.2),
      z: new Spring(0, 0.43, 0.2),
    };
  }, []);

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const o = getSim().nodes.sue_1.openness;
    const x = parts.x.step(breeze(t, -1.3, 0.45) * 0.045, dt);
    const z = parts.z.step(breeze(t + 4, -1.3, 0.45) * 0.03, dt);
    parts.top.set(x, 0.5, z);
    parts.bend.set(-x * 0.2 + 0.03, 0.24, -z * 0.2);
    parts.stem.update(parts.foot, parts.bend, parts.top);
    if (head.current) {
      head.current.position.set(x, 0, z);
      head.current.rotation.set(z * 0.9, 0, -x * 0.9);
    }
    let sum = 0;
    parts.list.forEach((p, i) => {
      const g = petals.current[i];
      const own = p.spring.step(o, dt);
      sum += own / 5;
      // Closed petals meet at the tip; a breath keeps the open flower alive.
      if (g) g.rotation.x = -deg(4 + own * (60 + p.lift * 2) + breeze(t * 1.2 + i, -1.3) * 2.2 * own);
    });
    // "Glows softly in darkness", and goes dark when it seals shut.
    const glow = sum * (0.85 + Math.sin(t * 1.1) * 0.15);
    parts.mat.emissiveIntensity = 0.03 + glow * 0.12;
    if (lamp.current) lamp.current.intensity = glow * 0.5;
    root.current?.scale.setScalar(Math.max(0.001, reached(4)));
  });

  return (
    <group position={[-1.3, 1.5, 0.45]}>
      <group ref={root}>
        <mesh geometry={parts.stem.geometry} castShadow frustumCulled={false}>
          <meshStandardMaterial color="#8bab46" roughness={0.55} />
        </mesh>
        <group ref={head}>
          <mesh position={[0, 0.56, 0]} castShadow>
            <latheGeometry args={[CUP, 36]} />
            <meshPhysicalMaterial color="#93b548" roughness={0.45} clearcoat={0.4} side={THREE.DoubleSide} />
          </mesh>
          {Array.from({ length: 5 }, (_, i) => (
            <group key={i} position={[0, 0.5, 0]} rotation={[0, (i / 5) * Math.PI * 2 + 0.98, 0]}>
              <mesh geometry={parts.sepal} position={[0, 0, -0.17]} rotation={[-0.95, 0, 0]} castShadow>
                <meshStandardMaterial color="#86a840" roughness={0.5} />
              </mesh>
            </group>
          ))}
          <group position={[0, 0.7, 0]}>
            <mesh>
              <cylinderGeometry args={[0.145, 0.07, 0.13, 32]} />
              <meshStandardMaterial color="#b6cf62" roughness={0.6} />
            </mesh>
            {parts.pod.map((p, i) => (
              <mesh key={i} position={[p[0], 0.067, p[1]]} scale={[1, 0.6, 1]}>
                <sphereGeometry args={[0.018, 10, 8]} />
                <meshStandardMaterial color="#f3dd86" roughness={0.6} />
              </mesh>
            ))}
            <pointLight ref={lamp} position={[0, 0.2, 0]} color="#cfc4ff" distance={2.2} />
          </group>
          <group position={[0, 0.58, 0]}>
            {parts.list.map((p, i) => (
              // The inner face looks at the axis, so opening tips each petal outwards.
              <group key={i} rotation={[0, (i / 5) * Math.PI * 2 + 0.35, 0]}>
                <group position={[0, 0, -0.14]}>
                  <group ref={(el) => void (petals.current[i] = el)}>
                    <mesh geometry={p.geo} material={parts.mat} castShadow />
                  </group>
                </group>
              </group>
            ))}
          </group>
        </group>
      </group>
    </group>
  );
}

const CUP = [[0.05, -0.12], [0.1, -0.1], [0.17, -0.05], [0.205, 0.02], [0.2, 0.08], [0.17, 0.11], [0.13, 0.1]].map(([x, y]) => new THREE.Vector2(x, y));

export function VelcrynLure() {
  const spin = useRef<THREE.Group>(null);
  const skin = useRef<THREE.Group>(null);
  const armRefs = useRef<(THREE.Group | null)[]>([]);
  const curlRefs = useRef<(THREE.Mesh | null)[]>([]);
  const { arms, curls, mat } = useMemo(() => {
    const r = rng(77);
    const black = new THREE.Color("#120609");
    const red = new THREE.Color("#a80d0c");
    const bright = new THREE.Color("#d42a10");
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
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
          44,
          14,
        ),
      };
    });
    const ink = new THREE.Color("#2b1722");
    const purple = new THREE.Color("#8c3565");
    const pink = new THREE.Color("#dd93b5");
    const curls = Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2 + r() * 0.4;
      const turns = 1.3 + r() * 0.8;
      const out = 0.07 + r() * 0.07;
      const up = 0.17 + r() * 0.13;
      // A spring-shaped strand that tightens as it rises.
      const pts = Array.from({ length: 22 }, (_, k) => {
        const t = k / 21;
        const q = t * turns * Math.PI * 2;
        const w = 0.05 * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5) * (1 - t * 0.35);
        const rad = out * (0.4 + t * 0.9) + Math.cos(q) * w;
        const lat = Math.sin(q) * w;
        return V(Math.cos(a) * rad - Math.sin(a) * lat, 0.05 + t * up, Math.sin(a) * rad + Math.cos(a) * lat);
      });
      const base = i % 4 === 0 ? ink : purple;
      return ribbonTube(pts, (t) => [0.0135 * (1 - t * 0.45), 0.0135 * (1 - t * 0.45)], (t) => base.clone().lerp(i % 4 === 0 ? purple : pink, t), 60, 8);
    });
    const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 });
    return { arms, curls, mat };
  }, []);

  useFrame(({ clock }, dt) => {
    const kait = getSim().nodes.F7OWER_kait;
    const t = clock.elapsedTime;
    if (spin.current) spin.current.rotation.y = kait.rotation;
    if (skin.current) skin.current.scale.setScalar(Math.max(0.001, 0.35 + 0.65 * reached(2)));
    const fling = Math.min(0.3, kait.velocity * kait.velocity * 0.03);
    arms.forEach((arm, i) => {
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
    <group position={[1.8, 0.72, 0.6]}>
      <mesh position={[0, 0.05, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.17, 0.24, 32]} />
        <meshStandardMaterial color="#1c2a26" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.17, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.122, 0.011, 10, 40]} />
        <meshStandardMaterial {...BRASS} />
      </mesh>
      <group ref={spin} position={[0, 0.18, 0]}>
        <group ref={skin}>
          <mesh position={[0, 0.02, 0]} scale={[1, 0.62, 1]}>
            <sphereGeometry args={[0.15, 28, 18]} />
            <meshPhysicalMaterial color="#1b0d15" roughness={0.35} clearcoat={0.9} />
          </mesh>
          {arms.map((arm, i) => (
            <group key={i} rotation={[0, -arm.angle, 0]}>
              <group ref={(el) => void (armRefs.current[i] = el)} position={[0.09, 0, 0]}>
                <mesh geometry={arm.geo} material={mat} castShadow receiveShadow />
              </group>
            </group>
          ))}
          {curls.map((g, i) => (
            <mesh key={i} ref={(el) => void (curlRefs.current[i] = el)} geometry={g} material={mat} castShadow />
          ))}
        </group>
      </group>
    </group>
  );
}

/** Blue pom-pom blossoms. Sylvie's motors turn them in the twin. */
export function PomPoms() {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const mesh = useMemo(() => {
    const cone = new THREE.ConeGeometry(0.017, 0.185, 5);
    cone.translate(0, 0.085, 0);
    return { cone, mat: new THREE.MeshStandardMaterial({ color: "#b9d2f6", roughness: 0.8 }) };
  }, []);
  const balls: { at: [number, number, number]; s: number }[] = [
    { at: [-0.28, 2.78, 0.42], s: 1.05 },
    { at: [-1.86, 2.18, 0.1], s: 0.6 },
    { at: [-1.72, 2.42, -0.1], s: 0.52 },
  ];
  const place = (im: THREE.InstancedMesh | null) => {
    if (!im || im.userData.ready) return;
    im.userData.ready = true;
    const o = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);
    const d = new THREE.Vector3();
    const r = rng(5);
    for (let i = 0; i < 420; i++) {
      const y = 1 - (i / 419) * 2;
      const a = i * 2.39996;
      const q = Math.sqrt(1 - y * y);
      d.set(Math.cos(a) * q, y, Math.sin(a) * q);
      o.quaternion.setFromUnitVectors(up, d);
      o.scale.setScalar(0.85 + r() * 0.35);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      im.setColorAt(i, new THREE.Color().setHSL(0.6 + r() * 0.03, 0.6, 0.68 + r() * 0.2));
    }
    im.instanceMatrix.needsUpdate = true;
  };
  const sway = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ clock }) => {
    const s = getSim().nodes.F7OWER_00;
    const k = Math.max(0.001, reached(7));
    sway.current.forEach((g, i) => {
      const w = breeze(clock.elapsedTime + i, balls[i].at[0], balls[i].at[2]);
      if (!g) return;
      g.rotation.set(w * 0.05, 0, -w * (i ? 0.1 : 0.03));
      g.scale.setScalar(k);
    });
    refs.current.forEach((g, i) => {
      if (!g) return;
      g.rotation.y = s.rotation[i % 2];
      g.scale.setScalar(balls[i].s);
    });
  });
  return (
    <>
      {balls.map((b, i) => (
        <group key={i} position={[b.at[0], b.at[1] - 1, b.at[2]]} ref={(el) => void (sway.current[i] = el)}>
          <group position={[0, 1, 0]}>
          {i > 0 && (
            <mesh position={[0, -0.5, 0]}>
              <cylinderGeometry args={[0.012, 0.016, 1, 6]} />
              <meshStandardMaterial color="#5f9331" />
            </mesh>
          )}
          <group ref={(el) => void (refs.current[i] = el)}>
            <instancedMesh ref={place} args={[mesh.cone, mesh.mat, 420]} castShadow />
          </group>
          </group>
        </group>
      ))}
    </>
  );
}
