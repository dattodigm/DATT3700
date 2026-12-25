import * as THREE from "three";

/** Mutable view state shared by the scroll driver and the render loop. Never goes through React. */
export interface Pose {
  pos: [number, number, number];
  target: [number, number, number];
  /** Fraction of the viewport to push the subject right (+) or left (-) on wide screens. */
  shift: number;
  xray: number;
}

export const POSES = {
  hero: { pos: [0.4, 2.9, 8.4], target: [0.3, 2.0, 0], shift: 0.2, xray: 0 },
  sentivora: { pos: [0.75, 3.35, 3.5], target: [0.4, 3.0, -0.3], shift: -0.2, xray: 0 },
  luminroot: { pos: [-2.3, 2.7, 4.0], target: [-1.3, 1.95, 0.5], shift: 0.2, xray: 0 },
  velcryn: { pos: [2.7, 2.3, 3.9], target: [1.75, 0.95, 0.6], shift: -0.2, xray: 0 },
  system: { pos: [-1.4, 2.6, 8.9], target: [0.5, 1.75, 0], shift: 0.22, xray: 1 },
  visitors: { pos: [-1.6, 2.6, 5.6], target: [-4.6, 2.9, -3.4], shift: 0.15, xray: 0 },
  timeline: { pos: [2.6, 3.0, 8.2], target: [0.4, 1.9, 0], shift: 0.22, xray: 0 },
  end: { pos: [0.3, 4.6, 8.8], target: [0.3, 1.5, 0], shift: 0.22, xray: 0 },
  console: { pos: [0.4, 2.9, 8.3], target: [0.45, 1.98, 0], shift: 0, xray: 0 },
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
  /** Pointer in -1..1, written by the page because its content sits above the canvas. */
  px: 0,
  py: 0,
  /** Smoothed values the scene reads. */
  xray: 0,
  grow: LAST_STAGE,
};

/** 0..1 as the smoothed timeline passes a stage. */
export const reached = (stage: number) => THREE.MathUtils.smoothstep(view.grow, stage - 0.75, stage);
