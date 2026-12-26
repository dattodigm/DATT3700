"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Html, Lightformer, OrbitControls, PerformanceMonitor } from "@react-three/drei";
import { Bloom, EffectComposer, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { getSim } from "@/lib/garden/sim";
import { LangCtx, lineMaterial, type Lang } from "./kit";
import { LuminrootVeil, SentivoraBloom, VelcrynLure } from "./specimens";
import { LAST_STAGE, PLACES, POSES, SPEC_IDS, THEMES, view, type Pose, type PoseId } from "./view";

declare global {
  interface Window {
    /** Set by tests to step frames by hand instead of running the render loop. */
    __gardenManual?: boolean;
    /** With __gardenManual, lets springs swing instead of settling at once. */
    __gardenLive?: boolean;
    __gardenStep?: (seconds: number, frames?: number) => void;
    __garden?: { view: typeof view; sim: ReturnType<typeof getSim> };
  }
}

function SimTick() {
  useFrame((_, dt) => getSim().tick(dt), -10);
  return null;
}

function ManualClock() {
  const { advance, gl } = useThree();
  useEffect(() => {
    if (!window.__gardenManual) return;
    let t = 0;
    window.__garden = { view, sim: getSim() };
    window.__gardenStep = (seconds, frames = 1) => {
      // Logic can be stepped without paying for a render each time.
      const sim = getSim();
      const n = Math.max(0, Math.round(seconds * 30) - frames);
      for (let i = 0; i < n; i++) sim.tick(1 / 30);
      t += n / 30;
      for (let i = 0; i < frames; i++) advance((t += 1 / 30));
    };
    return () => void delete window.__gardenStep;
  }, [advance, gl]);
  return null;
}

function CameraRig({ still }: { still: boolean }) {
  const { camera, size } = useThree();
  const s = useMemo(
    () => ({ pos: new THREE.Vector3(), tgt: new THREE.Vector3(), shift: 0, a: new THREE.Vector3(), b: new THREE.Vector3(), ready: false }),
    [],
  );
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }, dt) => {
    const cam = camera as THREE.PerspectiveCamera;
    const A: Pose = POSES[view.from];
    const B: Pose = POSES[view.to];
    const m = THREE.MathUtils.smootherstep(view.mix, 0, 1);
    const manual = typeof window !== "undefined" && window.__gardenManual;
    const snap = still || manual || !s.ready;
    const k = snap ? 1 : 1 - Math.exp(-dt * 4.5);
    const slow = snap ? 1 : 1 - Math.exp(-dt * 2.6);
    s.ready = true;
    view.grow += ((view.explore ? LAST_STAGE : view.stage) - view.grow) * (snap ? 1 : 1 - Math.exp(-dt * 2.4));
    view.signal += ((view.explore ? 0 : THREE.MathUtils.lerp(A.signal ?? 0, B.signal ?? 0, m)) - view.signal) * k;
    // In the timeline everything starts in pieces and comes together stage by stage.
    const loose = (1 - view.grow / LAST_STAGE) * 0.85;
    for (const id of SPEC_IDS) {
      const of = (p: Pose) => (p.focus === id ? (p.explode ?? 0) : 0);
      const away = (p: Pose) => (p.focus && p.focus !== id ? 1 : 0);
      const apart = view.explore ? (view.exploreApart ? 1 : 0) : Math.max(loose, THREE.MathUtils.lerp(of(A), of(B), m));
      view.apart[id] += (apart - view.apart[id]) * slow;
      view.aside[id] += ((view.explore ? 0 : THREE.MathUtils.lerp(away(A), away(B), m)) - view.aside[id]) * k;
    }
    const lead = m > 0.5 ? B : A;
    view.named = view.explore ? null : lead.explode ? (lead.focus ?? null) : null;

    // The console shows the scene in a landscape frame of its own.
    const wide = size.width >= 900 || view.to === "console";
    const shift = view.explore ? 0 : wide ? THREE.MathUtils.lerp(A.shift, B.shift, m) : 0;
    s.shift += (shift - s.shift) * k;
    // On phones the text card covers the lower half, so the subject moves up.
    const up = wide || view.explore ? 0 : 0.2;
    cam.setViewOffset(size.width, size.height, -s.shift * size.width, up * size.height, size.width, size.height);
    const fov = wide ? 34 : 50;
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    if (view.explore) return;

    const from = (p: Pose, v: [number, number, number], out: THREE.Vector3) => (p.focus ? out.set(...PLACES[p.focus]).add(tmp.set(...v)) : out.set(...v));
    from(A, A.pos, s.a).lerp(from(B, B.pos, s.b), m);
    if (!still) {
      s.a.x += view.px * 0.3 + Math.sin(clock.elapsedTime * 0.16) * 0.12;
      s.a.y += view.py * 0.12;
    }
    s.pos.lerp(s.a, k);
    from(A, A.target, s.a).lerp(from(B, B.target, s.b), m);
    s.tgt.lerp(s.a, k);
    cam.position.copy(s.pos);
    cam.lookAt(s.tgt);
  });
  return null;
}

/** A studio sweep that changes colour from plate to plate. */
function Backdrop() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        toneMapped: false,
        uniforms: { top: { value: new THREE.Color(THEMES.sky.top) }, bottom: { value: new THREE.Color(THEMES.sky.bottom) } },
        vertexShader: "varying vec3 d; void main() { d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader:
          "uniform vec3 top; uniform vec3 bottom; varying vec3 d; void main() { float h = smoothstep(-0.12, 0.3, normalize(d).y); vec3 c = mix(bottom, top, h); float floorGlow = exp(-pow((normalize(d).y + 0.1) * 5.0, 2.0)); c += (bottom - c) * floorGlow * 0.6; gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}",
      }),
    [],
  );
  const tmp = useMemo(() => ({ a: new THREE.Color(), b: new THREE.Color() }), []);
  const { camera } = useThree();
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const A = THEMES[POSES[view.from].theme];
    const B = THEMES[view.explore ? "mist" : POSES[view.to].theme];
    const m = view.explore ? 1 : THREE.MathUtils.smootherstep(view.mix, 0, 1);
    mat.uniforms.top.value.copy(tmp.a.set(A.top)).lerp(tmp.b.set(B.top), m);
    mat.uniforms.bottom.value.copy(tmp.a.set(A.bottom)).lerp(tmp.b.set(B.bottom), m);
    lineMaterial.color.copy(tmp.a.set(A.line)).lerp(tmp.b.set(B.line), m);
    ref.current?.position.copy(camera.position);
  });
  return (
    <mesh ref={ref} material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[40, 32, 16]} />
    </mesh>
  );
}

function Lights({ shadows }: { shadows: number }) {
  const key = useRef<THREE.DirectionalLight>(null);
  useEffect(() => {
    if (!key.current) return;
    key.current.target.position.set(0, 1.3, 0);
    key.current.target.updateMatrixWorld();
  }, []);
  return (
    <>
      <hemisphereLight args={["#dfeaff", "#8a9a7a", 0.5]} />
      <directionalLight
        ref={key}
        position={[-4.5, 7.5, 5.5]}
        intensity={2.2}
        color="#fff6e6"
        castShadow
        shadow-mapSize={[shadows, shadows]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-4.2}
        shadow-camera-right={4.2}
        shadow-camera-top={4.6}
        shadow-camera-bottom={-2}
        shadow-camera-far={22}
      />
      <directionalLight position={[5, 3, -6]} intensity={1.3} color="#bfe0ff" />
      {/* What the chrome reflects: a soft box overhead, open sky on one side, foliage on the other. */}
      <Environment resolution={256} frames={1}>
        <color attach="background" args={["#8fa3b3"]} />
        <Lightformer form="rect" position={[0, 6, 1]} rotation={[Math.PI / 2, 0, 0]} scale={[9, 7, 1]} intensity={3.2} color="#ffffff" />
        <Lightformer form="rect" position={[-7, 2.5, 2]} rotation={[0, Math.PI / 2, 0]} scale={[8, 6, 1]} intensity={1.6} color="#3f86ff" />
        <Lightformer form="rect" position={[7, 2, 1]} rotation={[0, -Math.PI / 2, 0]} scale={[6, 5, 1]} intensity={1.3} color="#c6f432" />
        <Lightformer form="rect" position={[2, 3, 8]} scale={[1.2, 7, 1]} intensity={4} color="#ffffff" />
        <Lightformer form="rect" position={[-3, 3, 8]} scale={[0.6, 7, 1]} intensity={3} color="#fff1d0" />
        <Lightformer form="circle" position={[3, 5, -6]} scale={3} intensity={5} color="#ffe9b0" />
        <Lightformer form="rect" position={[0, -3, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[14, 14, 1]} intensity={0.5} color="#e8ece4" />
      </Environment>
    </>
  );
}

export interface Hotspot {
  id: string;
  at: [number, number, number];
  label: string;
}

export interface TwinSceneProps {
  /** Start pose; the scroll driver takes over by writing to `view`. */
  pose?: PoseId;
  explore?: boolean;
  hotspots?: Hotspot[];
  onHotspot?: (id: string) => void;
  lang?: Lang;
  /** Stop rendering, for example when the canvas is off screen. */
  paused?: boolean;
  onReady?: () => void;
}

function Ready({ onReady }: { onReady?: () => void }) {
  const n = useRef(0);
  useFrame(() => {
    if (++n.current === 2) onReady?.();
  });
  return null;
}

export default function TwinScene({ pose = "hero", explore = false, lang = "zh", hotspots = [], onHotspot, paused = false, onReady }: TwinSceneProps) {
  const [low] = useState(() => window.matchMedia("(pointer: coarse), (max-width: 760px)").matches);
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [manual] = useState(() => !!window.__gardenManual);
  // Slower machines trade sharpness, then bloom, for smooth motion.
  const [quality, setQuality] = useState(2);
  useEffect(() => {
    view.explore = explore;
  }, [explore]);
  return (
    <Canvas
      shadows="percentage"
      frameloop={manual ? "never" : paused ? "never" : "always"}
      dpr={quality < 2 ? 1 : low ? [1, 1.5] : [1, 1.75]}
      camera={{ fov: 34, near: 0.1, far: 80, position: POSES[pose].pos }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.toneMappingExposure = 1;
      }}
    >
      {!manual && <PerformanceMonitor flipflops={2} bounds={() => [40, 90]} onDecline={() => setQuality((q) => Math.max(0, q - 1))} />}
      <SimTick />
      <ManualClock />
      <CameraRig still={still} />
      <Backdrop />
      <Lights shadows={low ? 1024 : 2048} />
      <LangCtx value={lang}>
        <Suspense fallback={null}>
          <SentivoraBloom />
          <LuminrootVeil />
          <VelcrynLure />
          <Ready onReady={onReady} />
        </Suspense>
      </LangCtx>
      {explore && <OrbitControls target={[0, 1.4, 0]} minDistance={2.2} maxDistance={12} minPolarAngle={0.35} maxPolarAngle={1.55} enablePan={false} enableDamping />}
      {hotspots.map((h) => (
        <Html key={h.id} position={h.at} center zIndexRange={[20, 10]}>
          <button className="twin-tag" onClick={() => onHotspot?.(h.id)}>
            {h.label}
          </button>
        </Html>
      ))}
      {!low && quality > 0 && (
        <EffectComposer multisampling={4}>
          <Bloom luminanceThreshold={1.0} intensity={0.5} radius={0.72} mipmapBlur />
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
