"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useSim } from "@/components/home/use-sim";
import { LAST_STAGE, view } from "@/components/twin/view";
import { emotions } from "@/lib/content/home";
import { getSim } from "@/lib/garden/sim";
import { EMOTION_COLORS } from "@/lib/utils";

const TwinScene = dynamic(() => import("@/components/twin/scene"), { ssr: false });

/** The 3D garden inside the console. Moving over it stands in for a visitor's face. */
export function TwinMonitor() {
  const [supported, setSupported] = useState<boolean | null>(null);
  useEffect(() => {
    view.from = view.to = "console";
    view.mix = 0;
    view.stage = LAST_STAGE;
    setSupported(!!document.createElement("canvas").getContext("webgl2"));
  }, []);
  const state = useSim((s) => s.reactor.current, "REST" as keyof typeof EMOTION_COLORS);
  const log = useSim((s) => s.log.slice(0, 5).map(({ id, target, address, args, source, handled }) => ({ id, target, address, args, source, handled })), [], 150);

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card" aria-label="3D view of the installation">
      <div
        className="relative aspect-[4/3] bg-background sm:aspect-video"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width;
          const y = (e.clientY - r.top) / r.height;
          view.px = x * 2 - 1;
          view.py = 1 - y * 2;
          getSim().pointer(x, y);
        }}
      >
        {supported && <TwinScene pose="console" />}
        {supported === false && (
          <p className="flex h-full items-center justify-center px-6 text-center text-sm text-muted-foreground">
            This device can&apos;t show the 3D view. Commands still run and appear in the log.
          </p>
        )}
        <span className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-semibold ${EMOTION_COLORS[state].bg} ${EMOTION_COLORS[state].text}`}>{state}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-border p-3">
        <span className="mr-1 text-xs text-muted-foreground">Act as a visitor</span>
        {emotions.map((e) => (
          <button key={e.id} onClick={() => getSim().express(e.id)} className="rounded-lg bg-secondary px-3 py-2 text-xs font-medium text-secondary-foreground hover:bg-secondary/70">
            {e.label.en}
          </button>
        ))}
        <button onClick={() => getSim().leave()} className="rounded-lg bg-secondary px-3 py-2 text-xs font-medium text-secondary-foreground hover:bg-secondary/70">
          Walk away
        </button>
      </div>
      <ol className="h-[7.6rem] space-y-1 overflow-hidden border-t border-border p-3 font-mono text-xs" aria-label="OSC log">
        {log.length === 0 && <li className="text-muted-foreground">Commands to the flowers appear here.</li>}
        {log.map((m) => (
          <li key={m.id} className="flex gap-3">
            <span className="w-14 shrink-0 text-muted-foreground">{m.source}</span>
            <span className="w-28 shrink-0 truncate text-muted-foreground">{m.target}</span>
            <span className="truncate">{[m.address, ...m.args.map((a) => (typeof a === "number" ? Math.round(a * 100) / 100 : a))].join(" ")}</span>
            {!m.handled && <span className="text-amber-400">not supported by this node</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}
