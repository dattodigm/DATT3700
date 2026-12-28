"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Html, Lightformer, OrbitControls, PerformanceMonitor } from "@react-three/drei";
import { Bloom, EffectComposer, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { getSim } from "@/lib/garden/sim";
import { blobMaterial, LangCtx, lineMaterial, type Lang } from "./kit";
import { LuminrootVeil, SentivoraBloom, setMossDensity, VelcrynLure } from "./specimens";
import { Screen } from "./screen";
import { ARRIVES, GROUND, LAST_STAGE, PLACES, POSES, risen, SPEC_IDS, view, type Pose, type PoseId } from "./view";

declare global {
  interface Window {
    /** Set by tests to step frames by hand instead of running the render loop. */
    __gardenManual?: boolean;
    /** With __gardenManual, lets springs swing instead of settling at once. */
    __gardenLive?: boolean;
    __gardenStep?: (seconds: number, frames?: number) => void;
    __garden?: { view: typeof view; sim: ReturnType<typeof getSim>; poses: typeof POSES };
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
    window.__garden = { view, sim: getSim(), poses: POSES };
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
    const step = THREE.MathUtils.smoothstep;
    // Inside the timeline the garden is still being built, whichever view of it is showing.
    const building = view.story && !view.explore ? 1 : 0;
    // From "fix the foundation" until the plinths close over them, the boxes stand open and messages run on the cables.
    // Only a stage that stops there opens them: winding the whole garden back or forward passes straight through.
    const wired = view.stage > 2.5 && view.stage < 6.5 ? building * step(view.grow, 2.25, 3) * (1 - step(view.grow, 6.1, 6.9)) : 0;
    view.signal += ((view.explore ? 0 : Math.max(wired, THREE.MathUtils.lerp(A.signal ?? 0, B.signal ?? 0, m))) - view.signal) * k;
    for (const id of SPEC_IDS) {
      const of = (p: Pose) => (p.focus === id ? (p.explode ?? 0) : 0);
      const away = (p: Pose) => ((p.focus && p.focus !== id) || p.away?.includes(id) ? 1 : 0);
      const taken = THREE.MathUtils.lerp(of(A), of(B), m);
      // In the timeline a specimen arrives in pieces and comes together as its stage is reached.
      const loose = building * 0.85 * (1 - step(view.grow, ARRIVES[id] - 0.75, ARRIVES[id]));
      const apart = view.explore ? (view.exploreApart ? 1 : 0) : Math.max(loose, taken);
      view.apart[id] += (apart - view.apart[id]) * slow;
      view.aside[id] += ((view.explore ? 0 : THREE.MathUtils.lerp(away(A), away(B), m)) - view.aside[id]) * k;
      view.open[id] += ((view.explore ? 0 : Math.max(wired, taken)) - view.open[id]) * slow;
    }
    const lead = m > 0.5 ? B : A;
    view.named = view.explore ? null : lead.explode ? (lead.focus ?? null) : null;
    view.lead = m > 0.5 ? view.to : view.from;
    // Plinths and moss belong to the garden views. In the timeline they arrive with the stage that built them.
    const dress = view.explore ? 1 : THREE.MathUtils.lerp(A.dress ?? 0, B.dress ?? 0, m) * step(view.grow, 6.2, 7);
    view.dress += (dress - view.dress) * slow;
    view.screen += ((view.explore ? 1 : THREE.MathUtils.lerp(A.screen ?? 0, B.screen ?? 0, m)) - view.screen) * k;
    // The round displays stay dark in the timeline until the stage where the flowers open their eyes.
    view.eyes += (Math.max(1 - building, step(view.grow, 5.5, 6), THREE.MathUtils.lerp(A.eyes ?? 0, B.eyes ?? 0, m)) - view.eyes) * k;
    const rise = risen();
    lineMaterial.opacity = 0.3 * (1 - rise);
    blobMaterial.opacity = 0.5 * (1 - rise);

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

    const from = (p: Pose, key: "pos" | "target", out: THREE.Vector3) => {
      if (!wide && p.narrow) return out.set(...p.narrow[key]);
      if (p.focus) return out.set(...PLACES[p.focus]).add(tmp.set(...p[key]));
      return p.bare ? out.set(...p.bare[key]).lerp(tmp.set(...p[key]), rise) : out.set(...p[key]);
    };
    from(A, "pos", s.a).lerp(from(B, "pos", s.b), m);
    if (!still) {
      s.a.x += view.px * 0.3 + Math.sin(clock.elapsedTime * 0.16) * 0.12;
      s.a.y += view.py * 0.12;
    }
    s.pos.lerp(s.a, k);
    from(A, "target", s.a).lerp(from(B, "target", s.b), m);
    s.tgt.lerp(s.a, k);
    cam.position.copy(s.pos);
    cam.lookAt(s.tgt);
  });
  return null;
}

/** One flat ground. The floor only hides what is below it and catches shadows, so there is no horizon. */
function Ground() {
  return (
    <>
      <color attach="background" args={[GROUND]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.006, 0]} renderOrder={-5}>
        <planeGeometry args={[90, 90]} />
        <meshBasicMaterial colorWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <shadowMaterial transparent opacity={0.15} />
      </mesh>
    </>
  );
}

function Lights({ shadows }: { shadows: number }) {
  const key = useRef<THREE.DirectionalLight>(null);
  useEffect(() => {
    if (!key.current) return;
    key.current.target.position.set(0, 1.6, 0);
    key.current.target.updateMatrixWorld();
  }, []);
  return (
    <>
      <hemisphereLight args={["#ffffff", "#b7baae", 0.62]} />
      <directionalLight
        ref={key}
        position={[-4.5, 9, 6]}
        intensity={2.1}
        color="#fff8ee"
        castShadow
        shadow-mapSize={[shadows, shadows]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={5}
        shadow-camera-left={-5.5}
        shadow-camera-right={6.5}
        shadow-camera-top={6}
        shadow-camera-bottom={-5}
        shadow-camera-far={28}
      />
      <directionalLight position={[5, 3.5, -6]} intensity={0.9} color="#eef3ff" />
      {/* What the chrome reflects: a white studio with one soft box overhead and strip lights in front. */}
      <Environment resolution={256} frames={1}>
        <color attach="background" args={["#b4b7b1"]} />
        <Lightformer form="rect" position={[0, 6, 1]} rotation={[Math.PI / 2, 0, 0]} scale={[9, 7, 1]} intensity={3.1} color="#ffffff" />
        <Lightformer form="rect" position={[-7, 2.5, 2]} rotation={[0, Math.PI / 2, 0]} scale={[8, 6, 1]} intensity={1.3} color="#f2f5f7" />
        <Lightformer form="rect" position={[7, 2, 1]} rotation={[0, -Math.PI / 2, 0]} scale={[6, 5, 1]} intensity={1.0} color="#e9efe2" />
        <Lightformer form="rect" position={[2, 3, 8]} scale={[1.2, 7, 1]} intensity={4} color="#ffffff" />
        <Lightformer form="rect" position={[-3, 3, 8]} scale={[0.6, 7, 1]} intensity={3} color="#fff6e6" />
        <Lightformer form="circle" position={[3, 5, -6]} scale={3} intensity={4} color="#fff1d2" />
        <Lightformer form="rect" position={[0, -3, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[14, 14, 1]} intensity={0.6} color="#d9dbd4" />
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
  /** The projection screen was clicked. */
  onScreen?: () => void;
  /** Words on the tag under the screen. */
  screenLabel?: string;
}

function Ready({ onReady }: { onReady?: () => void }) {
  const n = useRef(0);
  useFrame(() => {
    if (++n.current === 2) onReady?.();
  });
  return null;
}

export default function TwinScene({ pose = "hero", explore = false, lang = "zh", hotspots = [], onHotspot, paused = false, onReady, onScreen, screenLabel }: TwinSceneProps) {
  const [low] = useState(() => window.matchMedia("(pointer: coarse), (max-width: 760px)").matches);
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [manual] = useState(() => !!window.__gardenManual);
  useState(() => setMossDensity(low ? 0.55 : 1));
  // Slower machines trade sharpness, then bloom, for smooth motion.
  const [quality, setQuality] = useState(2);
  useEffect(() => {
    view.explore = explore;
  }, [explore]);
  return (
    <Canvas
      shadows="soft"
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
      <Ground />
      <Lights shadows={low ? 1024 : 2048} />
      <LangCtx value={lang}>
        <Suspense fallback={null}>
          <SentivoraBloom />
          <LuminrootVeil />
          <VelcrynLure />
          <Screen paused={paused} onOpen={onScreen} label={screenLabel} />
          <Ready onReady={onReady} />
        </Suspense>
      </LangCtx>
      {explore && <OrbitControls target={[0, 2.3, 0]} minDistance={3} maxDistance={16} minPolarAngle={0.35} maxPolarAngle={1.55} enablePan={false} enableDamping />}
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
