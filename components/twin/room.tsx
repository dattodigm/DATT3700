"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getSim } from "@/lib/garden/sim";
import { BRASS } from "./materials";
import { reached, view } from "./view";

/** Projection screen playing the exhibition film. */
function Screen({ playing }: { playing: boolean }) {
  const { tex, video } = useMemo(() => {
    const video = document.createElement("video");
    video.src = "/media/film.mp4";
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = "none";
    video.poster = "/media/film.jpg";
    const tex = new THREE.VideoTexture(video);
    tex.colorSpace = THREE.SRGBColorSpace;
    return { tex, video };
  }, []);
  const still = useMemo(() => {
    const t = new THREE.TextureLoader().load("/media/film.jpg");
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const cloth = useRef<THREE.Group>(null);
  const level = useRef(0);
  useEffect(() => {
    if (playing) void video.play().catch(() => {});
    else video.pause();
  }, [playing, video]);
  useEffect(() => () => {
    video.pause();
    video.removeAttribute("src");
    tex.dispose();
  }, [video, tex]);
  useFrame((_, dt) => {
    if (!mat.current) return;
    // Rolled up under its rail until the page turns to it.
    const on = Math.max(view.from === "visitors" ? 1 - view.mix : 0, view.to === "visitors" ? view.mix || Number(view.from === view.to) : 0, view.explore ? 1 : 0);
    const down = THREE.MathUtils.smoothstep(on, 0.15, 0.75);
    level.current += (down - level.current) * (window.__gardenManual ? 1 : Math.min(1, dt * 3.2));
    if (cloth.current) {
      cloth.current.scale.y = Math.max(0.001, level.current);
      cloth.current.parent!.visible = level.current > 0.004;
    }
    const live = video.readyState >= 2;
    const want = live ? tex : still;
    if (mat.current.map !== want) {
      mat.current.map = want;
      mat.current.needsUpdate = true;
    }
  });
  return (
    <group position={[-5.2, 4.62, -3.5]} rotation={[0, 0.46, 0]}>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.075, 0.075, 5.9, 16]} />
        <meshStandardMaterial {...BRASS} />
      </mesh>
      <group ref={cloth}>
        <mesh position={[0, -1.62, 0]}>
          <planeGeometry args={[5.64, 3.24]} />
          <meshStandardMaterial color="#fbf4e2" roughness={0.9} />
        </mesh>
        <mesh position={[0, -1.6, 0.012]}>
          <planeGeometry args={[5.4, 3.04]} />
          <meshBasicMaterial ref={mat} map={still} toneMapped={false} />
        </mesh>
        <mesh position={[0, -3.26, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.035, 0.035, 5.7, 12]} />
          <meshStandardMaterial color="#8a5a2e" roughness={0.6} />
        </mesh>
      </group>
    </group>
  );
}

/** The iPhone on a tripod that served as the camera (Continuity Camera). */
export const PHONE = new THREE.Vector3(3.0, 1.5, 1.35);

function Phone() {
  const led = useRef<THREE.MeshBasicMaterial>(null);
  const root = useRef<THREE.Group>(null);
  useFrame(() => {
    led.current?.color.set(getSim().face ? "#53ff9a" : "#3b4a55");
    root.current?.scale.setScalar(Math.max(0.001, reached(1)));
  });
  return (
    <group ref={root} position={PHONE} rotation={[0, 0.18, 0]}>
      <mesh castShadow>
        <boxGeometry args={[0.24, 0.48, 0.035]} />
        <meshStandardMaterial color="#121216" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.16, 0.02]}>
        <boxGeometry args={[0.24, 0.14, 0.025]} />
        <meshStandardMaterial color="#d4581c" roughness={0.4} metalness={0.3} />
      </mesh>
      {[-0.07, 0, 0.07].map((x) => (
        <mesh key={x} position={[x, 0.16, 0.036]}>
          <circleGeometry args={[0.027, 20]} />
          <meshStandardMaterial color="#050508" roughness={0.1} />
        </mesh>
      ))}
      <mesh position={[0, 0.06, 0.03]}>
        <circleGeometry args={[0.01, 12]} />
        <meshBasicMaterial ref={led} />
      </mesh>
      {[0, 2.1, 4.2].map((a) => (
        <mesh key={a} position={[Math.sin(a) * 0.17, -0.86, Math.cos(a) * 0.17]} rotation={[Math.cos(a) * -0.27, 0, Math.sin(a) * 0.27]}>
          <cylinderGeometry args={[0.012, 0.012, 1.3, 6]} />
          <meshStandardMaterial color="#1a1a20" />
        </mesh>
      ))}
    </group>
  );
}

export function Room({ filmPlaying }: { filmPlaying: boolean }) {
  return (
    <>
      <Screen playing={filmPlaying} />
      <Phone />
    </>
  );
}

/** What sits inside the boxes: the hidden host laptop, ESP32 boards and the message paths. */
const HOST = new THREE.Vector3(0.38, 0.85, -0.2);
const NODE_AT: Record<string, THREE.Vector3> = {
  face_track_1: new THREE.Vector3(0.05, 2.15, 0.1),
  eye_anime_1: new THREE.Vector3(0.75, 2.15, 0.1),
  sue_1: new THREE.Vector3(-1.25, 1.05, 0.55),
  F7OWER_kait: new THREE.Vector3(1.8, 0.35, 0.6),
  F7OWER_00: new THREE.Vector3(0.38, 1.65, -0.35),
};
const PACKET_COLOR: Record<string, string> = { BLOOM: "#f2a21b", ALERT: "#d8402c", SOOTHE: "#3f9a6d", REST: "#5a78b8" };
const MAX_PACKETS = 28;

export function Internals() {
  const root = useRef<THREE.Group>(null);
  const boards = useRef<Record<string, THREE.Mesh | null>>({});
  const packets = useRef<THREE.InstancedMesh>(null);
  const { curves, lines } = useMemo(() => {
    const curves: Record<string, THREE.QuadraticBezierCurve3> = {};
    const mk = (a: THREE.Vector3, b: THREE.Vector3, lift: number) =>
      new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, lift, 0.35)), b);
    curves.camera = mk(PHONE, HOST, 0.5);
    for (const [k, v] of Object.entries(NODE_AT)) curves[k] = mk(HOST, v, 0.25);
    const mat = new THREE.LineBasicMaterial({ color: "#b06a1c", transparent: true, opacity: 0.55 });
    const lines = Object.values(curves).map((c) => new THREE.Line(new THREE.BufferGeometry().setFromPoints(c.getPoints(28)), mat));
    return { curves, lines };
  }, []);
  const live = useRef<{ path: string; t: number; color: string; speed: number }[]>([]);
  const flash = useRef<Record<string, number>>({});
  const nextFrame = useRef(0);

  useEffect(() => {
    const sim = getSim();
    return sim.onOsc((m) => {
      if (live.current.length < MAX_PACKETS) live.current.push({ path: m.target, t: 0, color: PACKET_COLOR[sim.reactor.current], speed: 1.5 });
      flash.current[m.target] = 1;
    });
  }, []);

  useFrame(({ clock }, dt) => {
    const show = Math.max(view.xray, reached(3) * (1 - reached(4)) * 0.9);
    const g = root.current;
    const im = packets.current;
    if (!g || !im) return;
    g.visible = show > 0.02;
    if (!g.visible) {
      live.current.length = 0;
      return;
    }
    (lines[0].material as THREE.LineBasicMaterial).opacity = show * 0.8;
    if (getSim().face && clock.elapsedTime > nextFrame.current) {
      nextFrame.current = clock.elapsedTime + 0.35;
      live.current.push({ path: "camera", t: 0, color: "#2f7f93", speed: 1.1 });
    }
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    live.current = live.current.filter((p) => (p.t += dt * p.speed) < 1).slice(-MAX_PACKETS);
    for (let i = 0; i < MAX_PACKETS; i++) {
      const p = live.current[i];
      if (p) {
        curves[p.path].getPoint(p.t, o.position);
        o.scale.setScalar(p.path === "camera" ? 0.028 : 0.045);
        im.setColorAt(i, c.set(p.color).multiplyScalar(1.15));
      } else o.scale.setScalar(0);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    for (const [k, m] of Object.entries(boards.current)) {
      flash.current[k] = Math.max(0, (flash.current[k] ?? 0) - dt * 0.8);
      if (m) (m.material as THREE.MeshBasicMaterial).color.setRGB(0.2 + flash.current[k] * 2, 0.5 + flash.current[k], 1);
    }
  });

  return (
    <group ref={root}>
      {/* Host laptop */}
      <group position={HOST}>
        <mesh position={[0, -0.12, 0.12]}>
          <boxGeometry args={[0.72, 0.03, 0.46]} />
          <meshStandardMaterial color="#8d929c" metalness={0.7} roughness={0.35} />
        </mesh>
        <group position={[0, 0.12, -0.13]} rotation={[-0.28, 0, 0]}>
          <mesh>
            <boxGeometry args={[0.72, 0.46, 0.02]} />
            <meshStandardMaterial color="#0c0d12" />
          </mesh>
          <mesh position={[0, 0, 0.012]}>
            <planeGeometry args={[0.66, 0.4]} />
            <meshBasicMaterial color="#2f5bd8" />
          </mesh>
          {[0.1, 0.03, -0.04, -0.11].map((y, i) => (
            <mesh key={y} position={[-0.1 + i * 0.02, y, 0.014]}>
              <planeGeometry args={[0.36 - i * 0.06, 0.03]} />
              <meshBasicMaterial color={i === 0 ? "#ffb53c" : "#9fc0ff"} />
            </mesh>
          ))}
        </group>
      </group>
      {Object.entries(NODE_AT).map(([k, p]) => (
        <group key={k} position={p} rotation={[0.9, 0, 0]}>
          <mesh>
            <boxGeometry args={[0.3, 0.16, 0.02]} />
            <meshStandardMaterial color="#101a2c" roughness={0.5} />
          </mesh>
          <mesh position={[0.07, 0, 0.018]}>
            <boxGeometry args={[0.11, 0.11, 0.02]} />
            <meshStandardMaterial color="#c3c7cf" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh ref={(el) => void (boards.current[k] = el)} position={[-0.1, 0.04, 0.016]}>
            <circleGeometry args={[0.018, 12]} />
            <meshBasicMaterial toneMapped={false} />
          </mesh>
        </group>
      ))}
      {lines.map((l, i) => (
        <primitive key={i} object={l} />
      ))}
      <instancedMesh ref={packets} args={[undefined, undefined, MAX_PACKETS]} frustumCulled={false}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
