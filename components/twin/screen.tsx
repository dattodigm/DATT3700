"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { M } from "./kit";
import { view } from "./view";

/** Short loops from the show, played one after another. They are small, so the first screen does not wait for the whole film. */
const CLIPS = ["hands", "react", "wave", "smell", "camera", "point", "reach", "watch", "lean"];
const clip = (i: number) => `/media/clip_${CLIPS[i % CLIPS.length]}.mp4`;

/** Where the screen hangs: behind the garden to the right on a wide page, above it on a phone. `at` is the middle of its top edge. */
const WIDE = { at: [2.15, 6.3, -3.4] as [number, number, number], turn: -0.16, w: 4.4 };
const NARROW = { at: [0.1, 6.15, -3.4] as [number, number, number], turn: 0, w: 2.7 };

const cloth = new THREE.MeshStandardMaterial({ color: "#f6f6f2", roughness: 0.92, side: THREE.DoubleSide });

/**
 * A projection screen behind the garden, playing footage of the installation at the show.
 * It is down in the views that say so and rolled up out of sight in the others.
 */
export function Screen({ paused, onOpen, label }: { paused: boolean; onOpen?: () => void; label?: string }) {
  const wide = useThree((s) => s.size.width >= 900);
  const place = wide ? WIDE : NARROW;
  const h = (place.w * 9) / 16;
  const { video, film, still } = useMemo(() => {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "none";
    const film = new THREE.VideoTexture(video);
    film.colorSpace = THREE.SRGBColorSpace;
    const still = new THREE.TextureLoader().load("/media/clip_hands.jpg");
    still.colorSpace = THREE.SRGBColorSpace;
    return { video, film, still };
  }, []);
  const root = useRef<THREE.Group>(null);
  const drop = useRef<THREE.Group>(null);
  const image = useRef<THREE.MeshBasicMaterial>(null);
  const tag = useRef<HTMLButtonElement>(null);
  const state = useRef({ index: 0, playing: false, shown: false });

  useEffect(() => {
    const next = () => {
      state.current.index++;
      video.src = clip(state.current.index);
      void video.play().catch(() => {});
    };
    video.addEventListener("ended", next);
    return () => {
      video.removeEventListener("ended", next);
      video.pause();
      video.removeAttribute("src");
      video.load();
      film.dispose();
      still.dispose();
    };
  }, [video, film, still]);

  // The render loop stops while a full-width sheet covers the scene, and so does the film.
  useEffect(() => {
    if (!paused) return;
    video.pause();
    state.current.playing = false;
  }, [paused, video]);

  useFrame(() => {
    const s = state.current;
    const down = THREE.MathUtils.smoothstep(view.screen, 0.08, 0.92);
    if (root.current) root.current.visible = down > 0.004;
    if (drop.current) drop.current.scale.y = Math.max(0.001, down);
    // Tests step frames by hand and people who asked for less motion get the still.
    const want = down > 0.6 && !window.__gardenManual && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (want !== s.playing) {
      s.playing = want;
      if (want) {
        if (!video.getAttribute("src")) video.src = clip(s.index);
        void video.play().catch(() => (s.playing = false));
      } else video.pause();
    }
    // Once a frame has arrived, the last one stays up while the next loop loads.
    if (!s.shown && video.readyState >= 2 && video.currentTime > 0) s.shown = true;
    const map = s.shown ? film : still;
    if (image.current && image.current.map !== map) {
      image.current.map = map;
      image.current.needsUpdate = true;
    }
    if (tag.current) {
      const o = view.explore ? 0 : THREE.MathUtils.smoothstep(view.screen, 0.9, 1);
      tag.current.style.opacity = String(o);
      tag.current.style.visibility = o > 0.02 ? "visible" : "hidden";
    }
  });

  const over = (on: boolean) => void (document.body.style.cursor = on && onOpen && !view.explore ? "pointer" : "");
  useEffect(() => () => over(false));

  return (
    <group ref={root} position={place.at} rotation={[0, place.turn, 0]} visible={false}>
      {/* The case it rolls out of, hung on two lines from above */}
      <mesh rotation={[0, 0, Math.PI / 2]} material={M.gun}>
        <cylinderGeometry args={[0.055, 0.055, place.w + 0.36, 20]} />
      </mesh>
      {[-1, 1].map((x) => (
        <mesh key={x} position={[x * (place.w / 2 + 0.06), 4, 0]} material={M.gun}>
          <cylinderGeometry args={[0.006, 0.006, 8, 6]} />
        </mesh>
      ))}
      <group ref={drop}>
        <mesh position={[0, -(h + 0.2) / 2, 0]} material={cloth}>
          <planeGeometry args={[place.w + 0.2, h + 0.2]} />
        </mesh>
        <mesh
          position={[0, -(h + 0.2) / 2, 0.006]}
          onClick={(e) => {
            if (!onOpen || view.explore) return;
            e.stopPropagation();
            onOpen();
          }}
          onPointerOver={() => over(true)}
          onPointerOut={() => over(false)}
        >
          <planeGeometry args={[place.w, h]} />
          <meshBasicMaterial ref={image} map={still} toneMapped={false} color="#f2f2f2" />
        </mesh>
        <mesh position={[0, -(h + 0.2) - 0.02, 0]} rotation={[0, 0, Math.PI / 2]} material={M.gun}>
          <cylinderGeometry args={[0.022, 0.022, place.w + 0.24, 12]} />
        </mesh>
      </group>
      {label && onOpen && (
        <Html position={[0, -(h + 0.2) - 0.3, 0]} center zIndexRange={[18, 8]}>
          <button ref={tag} className="twin-tag screen-tag" tabIndex={-1} onClick={onOpen} style={{ opacity: 0, visibility: "hidden" }}>
            {label}
          </button>
        </Html>
      )}
    </group>
  );
}
