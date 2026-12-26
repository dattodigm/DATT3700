import * as THREE from "three";

export type SpecId = "sentivora" | "luminroot" | "velcryn";
export const SPEC_IDS: SpecId[] = ["sentivora", "luminroot", "velcryn"];

/** Backdrop colours, top to bottom, plus the colour of drawn lines on it. */
export const THEMES = {
  sky: { top: "#0b46d8", bottom: "#a8dcf5", line: "#ffffff" },
  mist: { top: "#bcc8cf", bottom: "#eef0ea", line: "#0c0f0d" },
  bone: { top: "#cfcabd", bottom: "#f3f0e6", line: "#0c0f0d" },
  night: { top: "#030407", bottom: "#0d1428", line: "#c6f432" },
  blue: { top: "#07167e", bottom: "#1d38d2", line: "#ffffff" },
} as const;
export type ThemeId = keyof typeof THEMES;

/** Mutable view state shared by the scroll driver and the render loop. Never goes through React. */
export interface Pose {
  pos: [number, number, number];
  target: [number, number, number];
  /** Fraction of the viewport to push the subject right (+) or left (-) on wide screens. */
  shift: number;
  theme: ThemeId;
  /** The specimen on show. The others step aside. */
  focus?: SpecId;
  /** 0 assembled, 1 taken apart with its parts named. */
  explode?: number;
  /** Signals run along the wires. */
  signal?: number;
}

/** Where each specimen stands. A pose with a focus is measured from there. */
export const PLACES: Record<SpecId, [number, number, number]> = {
  luminroot: [-1.85, 0, 0.3],
  sentivora: [0, 0, -0.35],
  velcryn: [1.8, 0, 0.55],
};

export const POSES = {
  hero: { pos: [0.4, 1.7, 9.3], target: [0, 1.3, 0], shift: 0.225, theme: "sky" },
  sentivora: { pos: [0.9, 1.9, 5.9], target: [0, 1.45, 0], shift: 0.2, theme: "mist", focus: "sentivora" },
  sentivoraX: { pos: [1.2, 1.8, 7.2], target: [0.75, 1.3, 0.3], shift: 0.2, theme: "mist", focus: "sentivora", explode: 1 },
  luminroot: { pos: [-0.8, 2.2, 5.6], target: [0, 1.25, 0], shift: -0.2, theme: "night", focus: "luminroot" },
  luminrootX: { pos: [-1.0, 2.7, 9.6], target: [0, 1.95, 0], shift: -0.2, theme: "night", focus: "luminroot", explode: 1 },
  velcryn: { pos: [0.9, 1.9, 4.7], target: [0, 0.78, 0], shift: 0.2, theme: "bone", focus: "velcryn" },
  velcrynX: { pos: [1.1, 2.5, 8.8], target: [0, 1.75, 0], shift: 0.2, theme: "bone", focus: "velcryn", explode: 1 },
  system: { pos: [1.2, 2.3, 9.4], target: [0, 1.25, 0], shift: -0.2, theme: "blue", signal: 1 },
  visitors: { pos: [2.6, 1.3, 8.2], target: [0, 1.4, 0], shift: -0.18, theme: "mist" },
  timeline: { pos: [1.6, 2.2, 9.6], target: [0, 1.6, 0], shift: 0.21, theme: "mist" },
  end: { pos: [0.2, 3.4, 9.2], target: [0, 1.2, 0], shift: 0.2, theme: "sky" },
  console: { pos: [0.2, 1.8, 7.4], target: [0, 1.3, 0], shift: 0, theme: "mist" },
} satisfies Record<string, Pose>;

export type PoseId = keyof typeof POSES;

export const LAST_STAGE = 8;

export const view = {
  from: "hero" as PoseId,
  to: "hero" as PoseId,
  mix: 0,
  /** Timeline stage 0..8, or LAST_STAGE outside the timeline. */
  stage: LAST_STAGE,
  explore: false,
  /** Taken apart while looking around freely. */
  exploreApart: false,
  /** Pointer in -1..1, written by the page because its content sits above the canvas. */
  px: 0,
  py: 0,
  /** Smoothed values the scene reads. */
  grow: LAST_STAGE,
  signal: 0,
  apart: { sentivora: 0, luminroot: 0, velcryn: 0 } as Record<SpecId, number>,
  aside: { sentivora: 0, luminroot: 0, velcryn: 0 } as Record<SpecId, number>,
  /** Part names show for this specimen only. */
  named: null as SpecId | null,
};

/** 0..1 as the smoothed timeline passes a stage. */
export const reached = (stage: number) => THREE.MathUtils.smoothstep(view.grow, stage - 0.75, stage);
