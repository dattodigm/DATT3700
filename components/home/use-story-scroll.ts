"use client";

import { useEffect, useState } from "react";
import { LAST_STAGE, view, type PoseId } from "@/components/twin/view";

/**
 * Turns scroll position into a camera move. Sections carry data-pose, timeline
 * entries carry data-stage. Each pose is held while its section fills the screen
 * and blends into the next one around the boundary.
 */
export function useStoryScroll() {
  const [active, setActive] = useState<PoseId>("hero");
  const [covered, setCovered] = useState(false);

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
      const mix = next ? Math.min(1, Math.max(0, (mid - (edge - half)) / (half * 2))) : 0;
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

      const cover = document.querySelector("[data-cover]")?.getBoundingClientRect();
      setCovered(!!cover && cover.top <= 0 && cover.bottom >= vh);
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
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      ro.disconnect();
    };
  }, []);

  return { active, covered };
}
