"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Html, Lightformer, OrbitControls, PerformanceMonitor } from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import { getSim } from "@/lib/garden/sim";
import { LuminrootVeil, PomPoms, SentivoraBloom, VelcrynLure } from "./flowers";
import { Garden } from "./garden";
import { Glasshouse } from "./glasshouse";
import { BACK_SUN } from "./materials";
import { Internals, Room } from "./room";
import { LAST_STAGE, POSES, view, type PoseId } from "./view";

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
    () => ({ pos: new THREE.Vector3(...POSES[view.to].pos), tgt: new THREE.Vector3(...POSES[view.to].target), shift: 0, a: new THREE.Vector3(), b: new THREE.Vector3(), ready: false }),
    [],
  );
  useFrame(({ clock }, dt) => {
    const cam = camera as THREE.PerspectiveCamera;
    const A = POSES[view.from];
    const B = POSES[view.to];
    const m = THREE.MathUtils.smootherstep(view.mix, 0, 1);
    const manual = typeof window !== "undefined" && window.__gardenManual;
    const k = still || manual || !s.ready ? 1 : 1 - Math.exp(-dt * 4.5);
    s.ready = true;
    view.xray += ((view.explore ? 0 : THREE.MathUtils.lerp(A.xray, B.xray, m)) - view.xray) * k;
    view.grow += ((view.explore ? LAST_STAGE : view.stage) - view.grow) * (manual || still ? 1 : 1 - Math.exp(-dt * 2.4));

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

    s.a.set(...A.pos).lerp(s.b.set(...B.pos), m);
    if (!still) {
      s.a.x += view.px * 0.22 + Math.sin(clock.elapsedTime * 0.16) * 0.1;
      s.a.y += view.py * 0.1;
    }
    s.pos.lerp(s.a, k);
    s.a.set(...A.target).lerp(s.b.set(...B.target), m);
    s.tgt.lerp(s.a, k);
    cam.position.copy(s.pos);
    cam.lookAt(s.tgt);
  });
  return null;
}

function Lights({ shadows }: { shadows: number }) {
  const key = useRef<THREE.DirectionalLight>(null);
  useEffect(() => {
    if (!key.current) return;
    key.current.target.position.set(0.3, 1.6, 0);
    key.current.target.updateMatrixWorld();
  }, []);
  return (
    <>
      <hemisphereLight args={["#cfe4e6", "#5d4a28", 0.42]} />
      <directionalLight
        ref={key}
        position={[-6.4, 6.6, 5.2]}
        intensity={2.7}
        color="#ffdca6"
        castShadow
        shadow-mapSize={[shadows, shadows]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-4}
        shadow-camera-far={20}
      />
      {/* The sun behind the glass: a warm edge on every petal */}
      <directionalLight position={BACK_SUN.clone().multiplyScalar(10)} intensity={2.4} color="#ffc06a" />
      <Environment resolution={128} frames={1}>
        <color attach="background" args={["#5d6f62"]} />
        <Lightformer position={[0, 5, -4]} scale={[12, 5, 1]} intensity={1.5} color="#ffe2a6" />
        <Lightformer position={[-5, 3, 3]} scale={[2, 6, 1]} intensity={2} color="#fffdf4" />
        <Lightformer position={[-2.4, 4, 5]} scale={[1.2, 5, 1]} intensity={2.4} color="#ffffff" />
        <Lightformer position={[5, 3, 2]} scale={[3, 5, 1]} intensity={0.8} color="#a9d6d2" />
        <Lightformer position={[0, -4, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[12, 12, 1]} intensity={0.25} color="#a4733c" />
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
  filmPlaying?: boolean;
  hotspots?: Hotspot[];
  onHotspot?: (id: string) => void;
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

export default function TwinScene({ pose = "hero", explore = false, filmPlaying = false, hotspots = [], onHotspot, paused = false, onReady }: TwinSceneProps) {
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
      camera={{ fov: 34, near: 0.1, far: 60, position: POSES[pose].pos }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 0.74;
      }}
    >
      <color attach="background" args={["#f0e6c8"]} />
      <fog attach="fog" args={["#ead9a8", 14, 40]} />
      {!manual && <PerformanceMonitor flipflops={2} bounds={() => [40, 90]} onDecline={() => setQuality((q) => Math.max(0, q - 1))} />}
      <SimTick />
      <ManualClock />
      <CameraRig still={still} />
      <Lights shadows={low ? 1024 : 2048} />
      <Suspense fallback={null}>
        <Glasshouse density={low ? 0.5 : 1} />
        <Garden density={low ? 0.55 : 1} />
        <SentivoraBloom />
        <LuminrootVeil />
        <VelcrynLure />
        <PomPoms />
        <Room filmPlaying={filmPlaying} />
        <Internals />
        <Ready onReady={onReady} />
      </Suspense>
      {explore && <OrbitControls target={[0.3, 2.05, 0]} minDistance={2.2} maxDistance={9.5} minPolarAngle={0.5} maxPolarAngle={1.52} minAzimuthAngle={-1.3} maxAzimuthAngle={1.3} enablePan={false} enableDamping />}
      {hotspots.map((h) => (
        <Html key={h.id} position={h.at} center zIndexRange={[20, 10]}>
          <button className="twin-tag" onClick={() => onHotspot?.(h.id)}>
            {h.label}
          </button>
        </Html>
      ))}
      {!low && quality > 0 && (
        <EffectComposer multisampling={4}>
          <Bloom luminanceThreshold={1.0} intensity={0.32} radius={0.7} mipmapBlur />
          <Vignette offset={0.3} darkness={0.48} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
