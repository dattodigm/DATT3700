"use client";

import { useEffect, useRef } from "react";
import { speeds } from "@/lib/content/home";
import { useLang } from "@/components/lang";

/**
 * Step period, share of the gap covered at each step and, for the servo, the largest
 * step as a share of its travel (4 of 140 degrees). From face_tracking.ino,
 * sue_main.ino and emotion_reactor.py in that order.
 */
const RULES = {
  head: { ms: 20, k: 0.4, cap: 4 / 140 },
  eye: { ms: 33, k: 0.18, cap: 1 },
  mood: { ms: 600, k: 0.12, cap: 1 },
};
type Row = keyof typeof RULES;
const ROWS: Row[] = ["head", "eye", "mood"];

/** Three dots chase one target, each at the pace of the part of the installation it stands for. */
export function Speeds() {
  const { t } = useLang();
  const area = useRef<HTMLDivElement>(null);
  const marks = useRef<Partial<Record<Row, HTMLElement | null>>>({});
  const dots = useRef<Partial<Record<Row, HTMLElement | null>>>({});

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pos: Record<Row, number> = { head: 0.5, eye: 0.5, mood: 0.5 };
    const acc: Record<Row, number> = { head: 0, eye: 0, mood: 0 };
    let target = 0.5;
    let touched = -Infinity;
    let width = el.clientWidth;
    let raf = 0;
    let last = 0;
    let seen = false;

    const draw = () => {
      for (const r of ROWS) {
        const m = marks.current[r];
        if (m) m.style.transform = `translateX(${target * width}px)`;
        const d = dots.current[r];
        if (d) d.style.transform = `translateX(${pos[r] * width}px)`;
      }
    };
    const frame = (now: number) => {
      raf = seen ? requestAnimationFrame(frame) : 0;
      const dt = Math.min(100, now - (last || now));
      last = now;
      // Left alone, the target steps from side to side so the three answers can be compared.
      if (!still && now - touched > 3500) target = Math.floor(now / 6000) % 2 ? 0.76 : 0.24;
      for (const r of ROWS) {
        const rule = RULES[r];
        acc[r] += dt;
        while (acc[r] >= rule.ms) {
          acc[r] -= rule.ms;
          const gap = target - pos[r];
          pos[r] += Math.sign(gap) * Math.min(Math.abs(gap) * rule.k, rule.cap);
        }
      }
      draw();
    };
    const aim = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      target = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      touched = performance.now();
      if (!raf) draw();
    };
    const ro = new ResizeObserver(() => {
      width = el.clientWidth;
      draw();
    });
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      last = 0;
      if (seen && !raf) raf = requestAnimationFrame(frame);
    });
    io.observe(el);
    el.addEventListener("pointermove", aim, { passive: true });
    el.addEventListener("pointerdown", aim, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      el.removeEventListener("pointermove", aim);
      el.removeEventListener("pointerdown", aim);
    };
  }, []);

  return (
    <div className="speeds" ref={area}>
      {speeds.rows.map((r) => (
        <div className="speeds-row" key={r.id}>
          <p className="speeds-head">
            <span>
              <b>{t(r.name)}</b>
              {t(r.where)}
            </span>
            <span>
              {t(speeds.tau)} <b>{t(r.tau)}</b>
            </span>
          </p>
          <div className="speeds-lane" aria-hidden>
            <em
              ref={(n) => {
                marks.current[r.id] = n;
              }}
            />
            <i
              ref={(n) => {
                dots.current[r.id] = n;
              }}
            />
          </div>
          <p className="speeds-rule">{t(r.rule)}</p>
        </div>
      ))}
    </div>
  );
}
