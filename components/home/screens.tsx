"use client";

import { useEffect, useRef } from "react";
import { screens } from "@/lib/content/home";
import { drawLotusEye, LOTUS_PATCH } from "@/lib/garden/lotus-eye";
import { getSim } from "@/lib/garden/sim";
import { useLang } from "@/components/lang";

const pct = (v: number) => `${(v / 240) * 100}%`;

/** The lotus display at full size, drawn by the same code as the one in the 3D flower. */
export function LotusScreen() {
  const { t } = useLang();
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g) return;
    let raf = 0;
    let drawn = -1;
    let seen = false;
    const frame = (now: number) => {
      raf = seen ? requestAnimationFrame(frame) : 0;
      const eye = getSim().nodes.sue_1.eye;
      // The firmware redraws every 33 ms; so does this.
      if (eye.frames === drawn) return;
      drawn = eye.frames;
      drawLotusEye(g, eye, now / 1000);
    };
    drawLotusEye(g, getSim().nodes.sue_1.eye, 0);
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      if (seen && !raf) raf = requestAnimationFrame(frame);
    });
    io.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);
  const P = LOTUS_PATCH;
  return (
    <figure className="screen">
      <div className="screen-face">
        <canvas ref={ref} width={240} height={240} aria-hidden />
        <i style={{ left: pct(P.x), top: pct(P.y), width: pct(P.w), height: pct(P.h) }} />
      </div>
      <figcaption>{t(screens.demo)}</figcaption>
    </figure>
  );
}

/** How much one canvas costs, in bytes: 16-bit colour, two bytes a pixel. */
export function MemoryBars() {
  const { t } = useLang();
  const max = screens.mem[0].bytes;
  return (
    <div className="mem" role="group" aria-label={t(screens.memTitle)}>
      <h4>{t(screens.memTitle)}</h4>
      {screens.mem.map((m) => (
        <div className="mem-row" key={m.kind} data-kind={m.kind}>
          <span>
            {t(m.label)}
            {m.save && <em>{t(m.save)}</em>}
          </span>
          <div className="mem-track">
            <div>
              <i style={{ width: `${(m.bytes / max) * 100}%` }} />
            </div>
            <output>{m.bytes.toLocaleString("en-US")} {t(screens.bytes)}</output>
          </div>
        </div>
      ))}
    </div>
  );
}
