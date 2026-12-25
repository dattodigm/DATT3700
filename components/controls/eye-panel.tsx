"use client";

import { useT } from "@/components/lang";
import { useState } from "react";
import { Eye } from "lucide-react";
import { cn } from "@/lib/utils";
import { XYPad } from "./xy-pad";

const MODES = [
  { id: 0, name: "Wander", description: "Looks around on its own" },
  { id: 1, name: "Follow", description: "Watches the tracked face" },
  { id: 2, name: "Animation", description: "Plays the 25-frame loop" },
];

export function EyePanel({ onSend, disabled }: { onSend: (address: string, args: (number | string)[]) => void; disabled?: boolean }) {
  const t = useT();
  const [mode, setMode] = useState<number | null>(null);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });

  const pick = (id: number) => {
    setMode(id);
    onSend("/mode", [id]);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
          <Eye className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-foreground">{t("Eye displays")}</h3>
          <p className="text-xs text-muted-foreground">{t("Round displays in the red and pink flowers")}</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {MODES.map((m) => (
          <button
            key={m.id}
            onClick={() => pick(m.id)}
            disabled={disabled}
            className={cn(
              "rounded-lg border p-3 text-left transition-colors",
              mode === m.id ? "border-primary bg-primary/10" : "border-border bg-card/50 hover:bg-muted/50"
            )}
          >
            <span className="text-sm font-medium text-foreground">{t(m.name)}</span>
            <span className="mt-1 block text-xs text-muted-foreground">{t(m.description)}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-col items-center rounded-xl border border-border bg-card/50 p-4">
        <XYPad
          label={t("Gaze")}
          x={gaze.x}
          y={gaze.y}
          xMin={-100}
          xMax={100}
          yMin={-100}
          yMax={100}
          size={180}
          disabled={disabled}
          onChange={(x, y) => {
            setGaze({ x, y });
            if (mode !== 1) pick(1);
            onSend("/track/norm", [(x + 100) / 200, (100 - y) / 200]);
          }}
        />
      </div>
    </div>
  );
}
