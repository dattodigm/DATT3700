"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { getSim } from "@/lib/garden/sim";
import { petalGeometry, ribbonTube } from "./geometry";
import { drawEye, petalTexture, rng, type PetalPaint } from "./textures";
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
  const yaw = useRef<THREE.Group>(null);
  const pitch = useRef<THREE.Group>(null);
  const petals = useRef<THREE.Group>(null);
  const root = useRef<THREE.Group>(null);
  const lens = useRef<THREE.Mesh>(null);
  const parts = useMemo(() => {
    const map = petalTexture(bloom.paint, bloom.id + 3);
    const mat = new THREE.MeshPhysicalMaterial({
      map,
      side: THREE.DoubleSide,
      roughness: 0.32,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      sheen: 0.2,
    });
    const r = rng(bloom.id * 31 + 7);
    const list = Array.from({ length: 6 }, (_, i) => ({
      geo: petalGeometry({
        length: 0.47 + r() * 0.09,
        width: (bloom.paint === "red" ? 0.25 : 0.215) + r() * 0.025,
        belly: 0.56,
        curl: -0.35 + r() * 0.5,
        cup: 0.5,
        ruffle: 0.25,
        seed: bloom.id * 10 + i,
      }),
      angle: (i / 6) * Math.PI * 2 + (r() - 0.5) * 0.18,
      open: 1.12 + (r() - 0.5) * 0.24,
    }));
    return { mat, list };
  }, [bloom]);

  useFrame(({ clock }) => {
    const sim = getSim();
    const n = sim.nodes.face_track_1;
    if (!yaw.current || !pitch.current || !petals.current || !root.current) return;
    yaw.current.rotation.y = deg(n.pan[bloom.id] - 90);
    pitch.current.rotation.x = deg((n.tilt[bloom.id] - 130) * 0.9 - 10);
    const t = clock.elapsedTime;
    const alert = sim.reactor.current === "ALERT" ? 1 : 0;
    petals.current.rotation.z = Math.sin(t * 0.7 + bloom.id) * 0.015 + alert * Math.sin(t * 46 + bloom.id) * 0.012;
    const s = Math.max(0.001, reached(1));
    root.current.scale.setScalar(s);
    if (lens.current) lens.current.visible = reached(6) > 0.5;
  });

  return (
    <group position={bloom.at}>
      <group ref={root}>
        {/* Servo stalk */}
        <mesh position={[0, -0.36, -0.02]} rotation={[0, 0, bloom.lean]} castShadow>
          <boxGeometry args={[0.07, 0.62, 0.07]} />
          <meshStandardMaterial color="#0c0c0f" roughness={0.55} />
        </mesh>
        <group ref={yaw}>
          <mesh position={[0, -0.03, -0.05]} castShadow>
            <boxGeometry args={[0.16, 0.11, 0.2]} />
            <meshStandardMaterial color="#0a0a0c" roughness={0.45} />
          </mesh>
          <group ref={pitch} scale={bloom.scale}>
            <mesh position={[0, 0, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.115, 0.05, 0.12, 20]} />
              <meshPhysicalMaterial color="#e9e4e2" roughness={0.35} clearcoat={1} />
            </mesh>
            <group ref={petals} position={[0, 0, 0.06]}>
              {parts.list.map((p, i) => (
                <group key={i} rotation={[0, 0, p.angle]}>
                  <mesh
                    geometry={p.geo}
                    material={parts.mat}
                    position={[0, 0.075, 0]}
                    rotation={[Math.PI / 2 - p.open, 0, 0]}
                    castShadow
                    receiveShadow
                  />
                </group>
              ))}
            </group>
            {bloom.eye ? (
              <>
                <mesh position={[0, 0, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.118, 0.118, 0.05, 32]} />
                  <meshStandardMaterial color="#07070a" roughness={0.3} />
                </mesh>
                <mesh ref={lens} position={[0, 0, 0.127]}>
                  <circleGeometry args={[0.104, 40]} />
                  <meshBasicMaterial map={eyeTex} toneMapped={false} />
                </mesh>
              </>
            ) : (
              <mesh position={[0, 0, 0.09]}>
                <sphereGeometry args={[0.07, 16, 12]} />
                <meshPhysicalMaterial color="#f1ece6" roughness={0.4} clearcoat={1} />
              </mesh>
            )}
          </group>
        </group>
      </group>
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
  const { geo, mat, pod } = useMemo(() => {
    const map = petalTexture("lotus");
    return {
      geo: petalGeometry({ length: 0.76, width: 0.6, belly: 0.6, curl: 0.95, cup: 0.55, round: 0.6 }),
      mat: new THREE.MeshPhysicalMaterial({
        map,
        side: THREE.DoubleSide,
        roughness: 0.5,
        clearcoat: 0.3,
        emissiveMap: map,
        emissive: new THREE.Color("#8f8bff"),
        emissiveIntensity: 0.12,
      }),
      pod: Array.from({ length: 7 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2;
        return i === 6 ? ([0, 0.05, 0] as const) : ([Math.cos(a) * 0.085, 0.03, Math.sin(a) * 0.085] as const);
      }),
    };
  }, []);

  useFrame(({ clock }) => {
    const sue = getSim().nodes.sue_1;
    const o = sue.openness;
    petals.current.forEach((p, i) => {
      if (p) p.rotation.x = -deg(6 + o * 62 + Math.sin(clock.elapsedTime * 0.8 + i) * 0.5);
    });
    // "Glows softly in darkness", and goes dark when it seals shut.
    mat.emissiveIntensity = 0.05 + o * 0.2 + Math.sin(clock.elapsedTime * 1.1) * 0.02;
    root.current?.scale.setScalar(Math.max(0.001, reached(4)));
  });

  return (
    <group position={[-1.3, 1.5, 0.45]}>
      <group ref={root}>
        <mesh position={[0, 0.2, 0]} castShadow>
          <cylinderGeometry args={[0.062, 0.08, 0.62, 16]} />
          <meshStandardMaterial color="#83a83a" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.54, 0]} scale={[1, 0.5, 1]} castShadow>
          <sphereGeometry args={[0.215, 24, 16]} />
          <meshPhysicalMaterial color="#8fb23c" roughness={0.5} clearcoat={0.3} />
        </mesh>
        <group position={[0, 0.7, 0]}>
          <mesh>
            <cylinderGeometry args={[0.13, 0.08, 0.1, 18]} />
            <meshStandardMaterial color="#a7cf5a" roughness={0.6} />
          </mesh>
          {pod.map((p, i) => (
            <mesh key={i} position={[p[0], p[1] + 0.03, p[2]]}>
              <sphereGeometry args={[0.032, 10, 8]} />
              <meshStandardMaterial color="#d3ea8f" roughness={0.6} />
            </mesh>
          ))}
        </group>
        <group position={[0, 0.58, 0]}>
          {Array.from({ length: 5 }, (_, i) => (
            // The inner face looks at the axis, so opening tips each petal outwards.
            <group key={i} rotation={[0, (i / 5) * Math.PI * 2 + 0.35, 0]}>
              <group position={[0, 0, -0.13]}>
                <group ref={(el) => void (petals.current[i] = el)} >
                  <mesh geometry={geo} material={mat} castShadow />
                </group>
              </group>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}

export function VelcrynLure() {
  const spin = useRef<THREE.Group>(null);
  const root = useRef<THREE.Group>(null);
  const skin = useRef<THREE.Group>(null);
  const { arms, curls, mat } = useMemo(() => {
    const r = rng(77);
    const black = new THREE.Color("#0b0609");
    const red = new THREE.Color("#c01310");
    const bright = new THREE.Color("#e23a16");
    const arms = Array.from({ length: 11 }, (_, i) => {
      const a = (i / 11) * Math.PI * 2 + (r() - 0.5) * 0.25;
      const reach = 0.52 + r() * 0.16;
      const h = 0.42 + r() * 0.16;
      const at = (rad: number, y: number, tw = 0) => new THREE.Vector3(Math.cos(a + tw) * rad, y, Math.sin(a + tw) * rad);
      const tw = (r() - 0.5) * 0.5;
      return ribbonTube(
        [at(0.1, 0), at(0.24, 0.05), at(reach * 0.78, 0.1, tw * 0.3), at(reach, h * 0.62, tw * 0.6), at(reach * 0.92, h, tw), at(reach * 0.7, h * 1.06, tw * 1.3)],
        (t) => {
          const flat = THREE.MathUtils.smoothstep(t, 0.35, 0.75);
          const tip = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (t - 0.86) / 0.14), 2)));
          return [(0.022 + flat * 0.004) * Math.max(0.15, tip), (0.022 + flat * 0.044) * Math.max(0.15, tip)];
        },
        (t) => (t < 0.45 ? black.clone().lerp(red, THREE.MathUtils.smoothstep(t, 0.22, 0.45)) : red.clone().lerp(bright, (t - 0.45) * 1.3)),
      );
    });
    const purple = new THREE.Color("#7a2a52");
    const pink = new THREE.Color("#c9789c");
    const curls = Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * Math.PI * 2 + r();
      const pts = Array.from({ length: 9 }, (_, k) => {
        const t = k / 8;
        const rad = 0.05 + t * 0.17 + Math.sin(t * 9 + i) * 0.035;
        return new THREE.Vector3(Math.cos(a + t * 1.6) * rad, 0.05 + t * (0.26 + r() * 0.05), Math.sin(a + t * 1.6) * rad);
      });
      return ribbonTube(pts, (t) => [0.016 * (1 - t * 0.4), 0.016 * (1 - t * 0.4)], (t) => purple.clone().lerp(pink, t), 26, 6);
    });
    const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.1 });
    return { arms, curls, mat };
  }, []);

  useFrame(() => {
    if (spin.current) spin.current.rotation.y = getSim().nodes.F7OWER_kait.rotation;
    if (skin.current) skin.current.scale.setScalar(Math.max(0.001, 0.35 + 0.65 * reached(2)));
  });

  return (
    <group position={[1.8, 0.72, 0.6]} ref={root}>
      <mesh position={[0, 0.06, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.17, 0.26, 20]} />
        <meshStandardMaterial color="#0a0a0c" roughness={0.4} />
      </mesh>
      <group ref={spin} position={[0, 0.16, 0]}>
        <group ref={skin}>
          <mesh position={[0, 0.02, 0]} scale={[1, 0.6, 1]}>
            <sphereGeometry args={[0.16, 20, 14]} />
            <meshPhysicalMaterial color="#120a10" roughness={0.35} clearcoat={0.8} />
          </mesh>
          {arms.map((g, i) => (
            <mesh key={i} geometry={g} material={mat} castShadow />
          ))}
          {curls.map((g, i) => (
            <mesh key={`c${i}`} geometry={g} material={mat} />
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
    const cone = new THREE.ConeGeometry(0.026, 0.17, 5);
    cone.translate(0, 0.085, 0);
    return { cone, mat: new THREE.MeshStandardMaterial({ color: "#a9c6ff", roughness: 0.85 }) };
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
    for (let i = 0; i < 260; i++) {
      const y = 1 - (i / 259) * 2;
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
  useFrame(() => {
    const s = getSim().nodes.F7OWER_00;
    const k = Math.max(0.001, reached(7));
    refs.current.forEach((g, i) => {
      if (!g) return;
      g.rotation.y = s.rotation[i % 2];
      g.scale.setScalar(k * balls[i].s);
    });
  });
  return (
    <>
      {balls.map((b, i) => (
        <group key={i} position={b.at}>
          {i > 0 && (
            <mesh position={[0, -0.5, 0]}>
              <cylinderGeometry args={[0.012, 0.016, 1, 6]} />
              <meshStandardMaterial color="#5f9331" />
            </mesh>
          )}
          <group ref={(el) => void (refs.current[i] = el)}>
            <instancedMesh ref={place} args={[mesh.cone, mesh.mat, 260]} castShadow />
          </group>
        </group>
      ))}
    </>
  );
}
