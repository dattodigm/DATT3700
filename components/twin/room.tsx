"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getSim } from "@/lib/garden/sim";
import { reached, view } from "./view";

const MOOD: Record<string, string> = { BLOOM: "#f0a52e", ALERT: "#e0202c", SOOTHE: "#3f9d7a", REST: "#4a49a8" };

/** Gallery wall washed in projected teal and violet. The light shifts with the flowers' mood. */
function Wall() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uMood: { value: new THREE.Color(MOOD.REST) }, uAmt: { value: 0.2 } },
        vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: `
          varying vec2 vUv; uniform float uTime; uniform vec3 uMood; uniform float uAmt;
          float n(vec2 p){ return sin(p.x*1.7+uTime*.13)*sin(p.y*2.3-uTime*.09)*.5+.5; }
          void main(){
            vec2 p = vUv;
            vec3 teal = vec3(.012,.085,.13), violet = vec3(.055,.02,.15), ink = vec3(.002,.003,.008);
            float m = smoothstep(.3,.66,p.x + .06*sin(p.y*5.+uTime*.1));
            vec3 c = mix(teal, violet, m);
            c *= .55 + .6*n(p*5.);
            float pool = exp(-pow((p.x-.56)*6.,2.) - pow((p.y-.46)*4.2,2.));
            c += uMood * pool * uAmt * .5;
            c = mix(c, ink, smoothstep(.72,.9,p.x));
            c *= smoothstep(1.,.45,p.y) * smoothstep(.15,.46,p.y);
            gl_FragColor = vec4(c, 1.);
            #include <colorspace_fragment>
          }`,
      }),
    [],
  );
  const target = useMemo(() => new THREE.Color(), []);
  useFrame(({ clock }, dt) => {
    const s = getSim().reactor.current;
    mat.uniforms.uTime.value = clock.elapsedTime;
    mat.uniforms.uMood.value.lerp(target.set(MOOD[s]), Math.min(1, dt * 1.8));
    const amt = s === "REST" ? 0.25 : 0.5;
    mat.uniforms.uAmt.value += (amt - mat.uniforms.uAmt.value) * Math.min(1, dt * 2);
  });
  return (
    <mesh position={[0, 4, -6]} material={mat}>
      <planeGeometry args={[30, 13]} />
    </mesh>
  );
}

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
  const level = useRef(0.16);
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
    // A dim ambience behind the garden; full brightness when the page turns to it.
    const on = Math.max(view.from === "visitors" ? 1 - view.mix : 0, view.to === "visitors" ? view.mix || Number(view.from === view.to) : 0, view.explore ? 0.8 : 0);
    level.current += (0.16 + on * 0.84 - level.current) * Math.min(1, dt * 3);
    mat.current.color.setScalar(level.current);
    const live = video.readyState >= 2;
    const want = live ? tex : still;
    if (mat.current.map !== want) {
      mat.current.map = want;
      mat.current.needsUpdate = true;
    }
  });
  return (
    <group position={[-5.2, 3.0, -3.8]} rotation={[0, 0.46, 0]}>
      <mesh>
        <planeGeometry args={[5.4, 3.04]} />
        <meshBasicMaterial ref={mat} map={still} toneMapped={false} />
      </mesh>
      <pointLight position={[0.8, 0, 1.6]} color="#7fc4e6" intensity={3} distance={6} />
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
      <Wall />
      <Screen playing={filmPlaying} />
      <Phone />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color="#0c0c12" roughness={0.75} />
      </mesh>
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
const PACKET_COLOR: Record<string, string> = { BLOOM: "#ffb53c", ALERT: "#ff3b45", SOOTHE: "#5fe0ae", REST: "#8e9bff" };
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
    const mat = new THREE.LineBasicMaterial({ color: "#7f8dff", transparent: true, opacity: 0.55 });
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
    (lines[0].material as THREE.LineBasicMaterial).opacity = show * 0.55;
    if (getSim().face && clock.elapsedTime > nextFrame.current) {
      nextFrame.current = clock.elapsedTime + 0.35;
      live.current.push({ path: "camera", t: 0, color: "#bfe9ff", speed: 1.1 });
    }
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    live.current = live.current.filter((p) => (p.t += dt * p.speed) < 1).slice(-MAX_PACKETS);
    for (let i = 0; i < MAX_PACKETS; i++) {
      const p = live.current[i];
      if (p) {
        curves[p.path].getPoint(p.t, o.position);
        o.scale.setScalar(p.path === "camera" ? 0.028 : 0.045);
        im.setColorAt(i, c.set(p.color).multiplyScalar(1.8));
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
