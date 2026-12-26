import * as THREE from "three";

export type SpecId = "sentivora" | "luminroot" | "velcryn";
export const SPEC_IDS: SpecId[] = ["sentivora", "luminroot", "velcryn"];

/** One quiet ground for the whole site, in the scene and on the page. The flowers bring the colour. */
export const GROUND = "#e2e3de";
export const INK = "#141714";

/** Mutable view state shared by the scroll driver and the render loop. Never goes through React. */
export interface Pose {
  pos: [number, number, number];
  target: [number, number, number];
  /** Fraction of the viewport to push the subject right (+) or left (-) on wide screens. */
  shift: number;
  /** The specimen on show. The others step aside. */
  focus?: SpecId;
  /** Specimens that step aside although nothing is singled out. */
  away?: SpecId[];
  /** 0 assembled, 1 taken apart with its parts named. */
  explode?: number;
  /** Signals run along the wires. */
  signal?: number;
  /** 1 stands the flowers on their plinths with moss, as in the show. */
  dress?: number;
  /** Where the camera stands while the plinths are still down. */
  bare?: { pos: [number, number, number]; target: [number, number, number] };
}

/** Where each specimen stands. A pose with a focus is measured from there. */
export const PLACES: Record<SpecId, [number, number, number]> = {
  luminroot: [-1.7, 0, 0.42],
  sentivora: [0, 0, -0.4],
  velcryn: [1.68, 0, 0.62],
};

/** The exhibition plinths: painted boxes of three heights. */
export const BOXES: Record<SpecId, { w: number; h: number; d: number }> = {
  sentivora: { w: 1.72, h: 1.5, d: 1.5 },
  luminroot: { w: 1.5, h: 0.92, d: 1.4 },
  velcryn: { w: 1.46, h: 0.4, d: 1.36 },
};

export const POSES = {
  hero: { pos: [0.5, 2.9, 12.8], target: [0, 2.2, 0], shift: 0.23, dress: 1 },
  sentivora: { pos: [0.9, 1.9, 5.9], target: [0, 1.45, 0], shift: 0.2, focus: "sentivora" },
  sentivoraX: { pos: [1.2, 1.8, 7.4], target: [0.75, 1.3, 0.3], shift: 0.2, focus: "sentivora", explode: 1 },
  luminroot: { pos: [-0.9, 2.0, 5.7], target: [0, 1.25, 0], shift: -0.2, focus: "luminroot" },
  luminrootX: { pos: [-1.0, 2.7, 9.6], target: [0, 1.95, 0], shift: -0.2, focus: "luminroot", explode: 1 },
  velcryn: { pos: [0.9, 1.9, 4.7], target: [0, 0.78, 0], shift: 0.2, focus: "velcryn" },
  velcrynX: { pos: [1.1, 2.5, 8.8], target: [0, 1.75, 0], shift: 0.2, focus: "velcryn", explode: 1 },
  /** The whole garden reacting, beside the emotion pool. */
  pool: { pos: [-0.6, 3.0, 12.4], target: [0, 2.2, 0], shift: -0.25, dress: 1, signal: 1 },
  /** Heads and the lotus eye chasing the pointer. */
  speeds: { pos: [-2.2, 2.7, 8.6], target: [-0.75, 2.15, 0], shift: -0.24, dress: 1, away: ["velcryn"] },
  /** One pose per pad in the console chapter. */
  padPetal: { pos: [0.5, 2.0, 5.6], target: [0, 1.2, 0], shift: 0.23, focus: "luminroot" },
  padEye: { pos: [0.7, 3.6, 3.5], target: [0, 1.5, 0.1], shift: 0.23, focus: "luminroot" },
  padFace: { pos: [0.3, 2.0, 6.6], target: [0, 1.5, 0], shift: 0.23, focus: "sentivora" },
  padMotor: { pos: [0.7, 2.0, 5.5], target: [0.05, 1.5, 0.1], shift: 0.23, focus: "sentivora" },
  /** The eye at the heart of the lotus, from above. */
  lotusEye: { pos: [-0.7, 3.7, 3.6], target: [0, 1.5, 0.1], shift: -0.22, focus: "luminroot" },
  /** Close on a round display of Sentivora. */
  eye: { pos: [1.75, 1.6, 3.6], target: [0.3, 1.35, 0.25], shift: -0.2, focus: "sentivora" },
  visitors: { pos: [3.2, 2.2, 11.8], target: [0, 2.2, 0], shift: -0.2, dress: 1 },
  timeline: { pos: [1.8, 3.0, 12.6], target: [0, 1.95, 0], shift: 0.23, dress: 1, bare: { pos: [1.6, 2.2, 9.8], target: [0, 1.55, 0] } },
  end: { pos: [0.3, 4.6, 12.4], target: [0, 2.0, 0], shift: 0.22, dress: 1 },
  console: { pos: [0.2, 2.6, 10.4], target: [0, 2.0, 0], shift: 0, dress: 1 },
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
  dress: 1,
  apart: { sentivora: 0, luminroot: 0, velcryn: 0 } as Record<SpecId, number>,
  aside: { sentivora: 0, luminroot: 0, velcryn: 0 } as Record<SpecId, number>,
  /** Part names show for this specimen only. */
  named: null as SpecId | null,
  /** The pose whose side notes are showing. */
  lead: "hero" as PoseId,
};

/** 0..1 as the smoothed timeline passes a stage. */
export const reached = (stage: number) => THREE.MathUtils.smoothstep(view.grow, stage - 0.75, stage);

/** How far the plinths have risen, eased. Moss follows once they are nearly up. */
export const risen = () => THREE.MathUtils.smootherstep(view.dress, 0, 0.8);
export const mossy = () => THREE.MathUtils.smoothstep(view.dress, 0.55, 1);
