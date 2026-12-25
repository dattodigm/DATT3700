"use client";

import { useT } from "@/components/lang";
import { useState } from "react";
import { motion } from "framer-motion";
import { Zap, Play, Square } from "lucide-react";
import { cn } from "@/lib/utils";
import { MotorSlider } from "./motor-slider";
import { KAIT_MOTION_PRESETS } from "@/lib/types";

interface KaitPanelProps {
  deviceName: string;
  onMotorChange: (speed: number) => void;
  onMotionPreset: (mode: number) => void;
  onStop: () => void;
  disabled?: boolean;
}

export function KaitPanel({
  deviceName,
  onMotorChange,
  onMotionPreset,
  onStop,
  disabled = false,
}: KaitPanelProps) {
  const t = useT();
  const [motorSpeed, setMotorSpeed] = useState(0);
  const [activePreset, setActivePreset] = useState<number | null>(null);

  const handleMotorChange = (speed: number) => {
    setMotorSpeed(speed);
    onMotorChange(speed);
  };

  const handlePreset = (mode: number) => {
    setActivePreset(mode);
    onMotionPreset(mode);
    // Reset after preset duration
    const preset = KAIT_MOTION_PRESETS.find((p) => p.id === mode);
    if (preset) {
      setTimeout(() => setActivePreset(null), preset.duration);
    }
  };

  const handleStop = () => {
    setMotorSpeed(0);
    setActivePreset(null);
    onStop();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
          <Zap className="h-5 w-5 text-accent" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-foreground">{t("Rotating motor")}</h3>
          <p className="text-xs text-muted-foreground">{t("One DC motor with six motions")}</p>
        </div>
      </div>

      {/* Motor Speed Slider */}
      <div className="rounded-xl border border-border bg-card/50 p-4">
        <MotorSlider
          label={t("Motor Speed")}
          value={motorSpeed}
          onChange={handleMotorChange}
          disabled={disabled || activePreset !== null}
        />
      </div>

      {/* Motion Presets */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-foreground">{t("Motion Presets")}</span>
          <span className="text-xs text-muted-foreground">
            {activePreset ? `${t("Running preset")} ${activePreset}` : t("Select a preset")}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {KAIT_MOTION_PRESETS.map((preset) => (
            <motion.button
              key={preset.id}
              onClick={() => handlePreset(preset.id)}
              disabled={disabled || activePreset !== null}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className={cn(
                "relative flex flex-col items-start rounded-lg border p-3 text-left transition-colors",
                activePreset === preset.id
                  ? "border-accent bg-accent/10"
                  : "border-border bg-card/50 hover:border-border/80 hover:bg-muted/50",
                (disabled || activePreset !== null) && "cursor-not-allowed opacity-50"
              )}
            >
              <div className="flex items-center gap-2">
                {activePreset === preset.id ? (
                  <div className="h-2 w-2 animate-pulse rounded-full bg-accent" />
                ) : (
                  <Play className="h-3 w-3 text-muted-foreground" />
                )}
                <span className="text-sm font-medium text-foreground">
                  {t(preset.name)}
                </span>
              </div>
              <span className="mt-1 text-xs text-muted-foreground">
                {t(preset.description)}
              </span>
              <span className="mt-1 text-[10px] text-muted-foreground/70">
                ~{preset.duration / 1000}s
              </span>
            </motion.button>
          ))}
        </div>
      </div>

      {/* Emergency Stop */}
      <button
        onClick={handleStop}
        disabled={disabled}
        className={cn(
          "flex w-full items-center justify-center gap-2 rounded-lg bg-destructive px-4 py-3 text-sm font-semibold text-destructive-foreground transition-colors hover:bg-destructive/90",
          disabled && "cursor-not-allowed opacity-50"
        )}
      >
        <Square className="h-4 w-4" />
        {t("Emergency Stop")}
      </button>
    </div>
  );
}
