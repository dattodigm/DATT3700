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
 *
 * Elements with data-pop are the slots of cards that pop up inside the timeline.
 * The attribute's value says where its card is: "" still to come, "in" being read,
 * "gone" stepped aside. The stylesheet does the moving.
 */
export function useStoryScroll(root: RefObject<HTMLElement | null>) {
  const [active, setActive] = useState<PoseId>("hero");
  const [covered, setCovered] = useState(false);
  const [chapter, setChapter] = useState(0);
  const [reach, setReach] = useState(0);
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

      // The garden stands whole until the first stage of the timeline comes up, then winds back and grows stage by stage.
      let stage = LAST_STAGE;
      let inside = false;
      const story = document.querySelector("[data-story]")?.getBoundingClientRect();
      if (story && story.bottom > 0) {
        for (const el of document.querySelectorAll<HTMLElement>("[data-stage]")) {
          if (el.getBoundingClientRect().top < vh * 0.42) {
            stage = Number(el.dataset.stage);
            inside = true;
          }
        }
      }
      view.story = inside;
      view.stage = stage;

      // A card steps aside once most of it has been scrolled past, a little before the next stage starts to grow.
      for (const el of document.querySelectorAll<HTMLElement>("[data-pop]")) {
        const r = el.getBoundingClientRect();
        const at = r.bottom < vh * 0.34 ? "gone" : r.top < vh * 0.88 ? "in" : "";
        if (el.dataset.pop !== at) el.dataset.pop = at;
      }

      // The scene is gone once a cover's top edge is well up the screen, and back as its end leaves.
      let veil = 0;
      for (const el of document.querySelectorAll<HTMLElement>("[data-cover]")) {
        const r = el.getBoundingClientRect();
        veil = Math.max(veil, Math.min(clamp01((vh * 0.92 - r.top) / (vh * 0.5)), clamp01((r.bottom - vh * 0.08) / (vh * 0.5))));
      }
      root.current?.style.setProperty("--veil", veil.toFixed(3));
      setCovered(veil >= 1);

      // `far` is the last stop passed, which is how far the stem is filled. `now` is the chapter being read:
      // a stage of the timeline that follows one of its stops belongs to the timeline again.
      const line = vh * 0.55;
      const marks: number[] = [];
      let far = 0;
      let now = 0;
      let storyAt = 0;
      for (const el of document.querySelectorAll<HTMLElement>("[data-chapter], [data-stage]")) {
        const top = el.getBoundingClientRect().top;
        if (el.hasAttribute("data-chapter")) {
          if (el.hasAttribute("data-story")) storyAt = marks.length;
          if (top < line) far = now = marks.length;
          marks.push(top);
        } else if (top < line) now = storyAt;
      }
      const end = far + 1 < marks.length ? marks[far + 1] : document.documentElement.getBoundingClientRect().bottom;
      const within = end > marks[far] ? clamp01((line - marks[far]) / (end - marks[far])) : 0;
      root.current?.style.setProperty("--rail", (marks.length > 1 ? Math.min(1, (far + within) / (marks.length - 1)) : 0).toFixed(4));
      setChapter(now);
      setReach(far);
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

  return { active, covered, chapter, reach, moved };
}
