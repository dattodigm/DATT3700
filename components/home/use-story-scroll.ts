"use client";

import { useEffect, useState, type RefObject } from "react";
import { LAST_STAGE, view, type PoseId } from "@/components/twin/view";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Turns scroll position into a camera move. Sections carry data-pose, timeline
 * entries carry data-stage. Each pose is held while its section fills the screen
 * and blends into the next one around the boundary.
 *
 * Sections with data-cover hold flat content that needs the whole width: the scene
 * fades into the ground as one arrives. Elements with data-chapter are the stops
 * on the rail; how far the reader has come is written to --rail on `root`.
 */
export function useStoryScroll(root: RefObject<HTMLElement | null>) {
  const [active, setActive] = useState<PoseId>("hero");
  const [covered, setCovered] = useState(false);
  const [chapter, setChapter] = useState(0);
  const [moved, setMoved] = useState(false);

  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      if (view.explore) return;
      const vh = window.innerHeight;
      const sections = [...document.querySelectorAll<HTMLElement>("[data-pose]")];
      if (!sections.length) return;
      const mid = vh / 2;
      const half = vh * 0.38;
      let i = sections.findIndex((s) => s.getBoundingClientRect().bottom + half > mid);
      if (i < 0) i = sections.length - 1;
      const next = sections[i + 1];
      const edge = sections[i].getBoundingClientRect().bottom;
      const mix = next ? clamp01((mid - (edge - half)) / (half * 2)) : 0;
      view.from = sections[i].dataset.pose as PoseId;
      view.to = (mix > 0 && next ? next : sections[i]).dataset.pose as PoseId;
      view.mix = mix;
      setActive(mix > 0.5 ? view.to : view.from);

      let stage = LAST_STAGE;
      const story = document.querySelector("[data-story]")?.getBoundingClientRect();
      if (story && story.top < vh * 0.7 && story.bottom > 0) {
        stage = 0;
        for (const el of document.querySelectorAll<HTMLElement>("[data-stage]")) {
          if (el.getBoundingClientRect().top < vh * 0.62) stage = Number(el.dataset.stage);
        }
      }
      view.stage = stage;

      // The scene is gone once a cover's top edge is well up the screen, and back as its end leaves.
      let veil = 0;
      for (const el of document.querySelectorAll<HTMLElement>("[data-cover]")) {
        const r = el.getBoundingClientRect();
        veil = Math.max(veil, Math.min(clamp01((vh * 0.92 - r.top) / (vh * 0.5)), clamp01((r.bottom - vh * 0.08) / (vh * 0.5))));
      }
      root.current?.style.setProperty("--veil", veil.toFixed(3));
      setCovered(veil >= 1);

      const line = vh * 0.55;
      const marks = [...document.querySelectorAll<HTMLElement>("[data-chapter]")].map((el) => el.getBoundingClientRect().top);
      let c = 0;
      marks.forEach((top, k) => {
        if (top < line) c = k;
      });
      const end = c + 1 < marks.length ? marks[c + 1] : document.documentElement.getBoundingClientRect().bottom;
      const within = end > marks[c] ? clamp01((line - marks[c]) / (end - marks[c])) : 0;
      root.current?.style.setProperty("--rail", (marks.length > 1 ? Math.min(1, (c + within) / (marks.length - 1)) : 0).toFixed(4));
      setChapter(c);
      setMoved(window.scrollY > 24);
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    // Text reflows after fonts or a language switch move every boundary.
    const ro = new ResizeObserver(queue);
    ro.observe(document.body);
    // A section can change its pose without any scrolling, as the console pads do.
    const mo = new MutationObserver(queue);
    if (root.current) mo.observe(root.current, { subtree: true, attributes: true, attributeFilter: ["data-pose"] });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      ro.disconnect();
      mo.disconnect();
    };
  }, [root]);

  return { active, covered, chapter, moved };
}
