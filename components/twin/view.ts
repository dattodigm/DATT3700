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
  /** 1 rolls the projection screen down. */
  screen?: number;
  /** 1 switches the round displays on, even at a point of the timeline where they are still dark. */
  eyes?: number;
  /** Where the camera stands while the plinths are still down. */
  bare?: { pos: [number, number, number]; target: [number, number, number] };
  /** Where the camera stands on a narrow screen, when what it looks at hangs somewhere else there. */
  narrow?: { pos: [number, number, number]; target: [number, number, number] };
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

/** What is left of a box when it is drawn cut open: the top of it, with the boards inside. Lower than the lowest plinth, which closes over it. */
export const CRATE_H = 0.38;

export const POSES = {
  hero: { pos: [0.5, 3.35, 12.8], target: [0, 2.75, 0], shift: 0.19, dress: 1, screen: 1 },
  sentivora: { pos: [0.9, 1.9, 5.9], target: [0, 1.45, 0], shift: 0.2, focus: "sentivora" },
  sentivoraX: { pos: [1.2, 2.0, 8.0], target: [0.75, 1.42, 0.3], shift: 0.2, focus: "sentivora", explode: 1 },
  luminroot: { pos: [-0.9, 2.0, 5.7], target: [0, 1.25, 0], shift: -0.2, focus: "luminroot" },
  luminrootX: { pos: [-1.0, 2.9, 10.3], target: [0, 2.12, 0], shift: -0.2, focus: "luminroot", explode: 1 },
  velcryn: { pos: [0.9, 1.9, 4.7], target: [0, 0.78, 0], shift: 0.2, focus: "velcryn" },
  velcrynX: { pos: [1.1, 2.6, 9.2], target: [0, 1.85, 0], shift: 0.2, focus: "velcryn", explode: 1 },
  /** The whole garden reacting, beside the emotion pool. This is March in the timeline: no plinths yet, the boxes open. */
  pool: { pos: [0.6, 2.4, 12.2], target: [0, 1.45, 0], shift: 0.25, signal: 1 },
  /** Heads and the lotus eye chasing the pointer. */
  speeds: { pos: [-0.3, 2.4, 9.6], target: [-0.75, 1.6, 0], shift: 0.25, away: ["velcryn"] },
  /** One pose per pad of the console. These sit inside the timeline, where each flower stands on its opened box. */
  padPetal: { pos: [0.5, 2.3, 6.8], target: [0, 1.6, 0], shift: 0.24, focus: "luminroot" },
  padEye: { pos: [0.35, 1.5, 2.5], target: [-0.12, 0.6, 0.2], shift: 0.24, focus: "luminroot", eyes: 1 },
  padFace: { pos: [0.3, 2.4, 7.6], target: [0, 1.9, 0], shift: 0.24, focus: "sentivora" },
  padMotor: { pos: [0.9, 2.2, 7.4], target: [0.05, 1.8, 0.1], shift: 0.24, focus: "sentivora" },
  /** The lotus's eye, on the soil at its foot. */
  lotusEye: { pos: [0.35, 1.5, 2.5], target: [-0.12, 0.6, 0.2], shift: 0.24, focus: "luminroot" },
  /** Close on a round display of Sentivora. */
  eye: { pos: [1.75, 1.98, 3.6], target: [0.3, 1.73, 0.25], shift: 0.22, focus: "sentivora" },
  /** The film from the show, on the screen behind the garden. */
  visitors: { pos: [1.2, 3.5, 7.4], target: [1.75, 3.95, -3.4], shift: 0.2, dress: 1, screen: 1, narrow: { pos: [0.1, 4.5, 5.2], target: [0.1, 6.0, -3.4] } },
  timeline: { pos: [1.8, 3.0, 12.8], target: [0, 1.95, 0], shift: 0.25, dress: 1, bare: { pos: [1.5, 2.5, 12.0], target: [0, 1.45, 0] } },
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
  /** True while the page is inside the timeline. */
  story: false,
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
  /** How far the box under each specimen stands cut open, with its boards pulled out. */
  open: { sentivora: 0, luminroot: 0, velcryn: 0 } as Record<SpecId, number>,
  /** The projection screen, 0 rolled up to 1 down. */
  screen: 0,
  /** The round displays, 0 dark to 1 switched on. */
  eyes: 1,
  /** Part names show for this specimen only. */
  named: null as SpecId | null,
  /** The pose whose side notes are showing. */
  lead: "hero" as PoseId,
};

/** 0..1 as the smoothed timeline passes a stage. */
export const reached = (stage: number) => THREE.MathUtils.smoothstep(view.grow, stage - 0.75, stage);

/** The stage at which each specimen joins the timeline. */
export const ARRIVES: Record<SpecId, number> = { sentivora: 1, velcryn: 2, luminroot: 4 };

/** How far the plinths have risen, eased. Moss follows once they are nearly up. */
export const risen = () => THREE.MathUtils.smootherstep(view.dress, 0, 0.8);
/** How far the cut-open box has come up under a specimen, eased. */
export const opened = (id: SpecId) => THREE.MathUtils.smootherstep(view.open[id], 0, 1);
/** Height of a specimen's foot above the floor: on its plinth, or on the box drawn open. */
export const lifted = (id: SpecId) => Math.max(BOXES[id].h * risen(), CRATE_H * opened(id));
export const mossy = () => THREE.MathUtils.smoothstep(view.dress, 0.55, 1);
