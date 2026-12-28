"use client";

import { useT } from "@/components/lang";
import { useState } from "react";
import { motion } from "framer-motion";
import { Flower2, Square, AlertTriangle, Leaf, Moon, Eye, Wind, Heart } from "lucide-react";
import { cn } from "@/lib/utils";
import { SUE_STATE_PRESETS } from "@/lib/types";
import { XYPad } from "./xy-pad";

interface SuePanelProps {
  deviceName: string;
  onStateChange: (state: string) => void;
  /** Opening in percent and the time per degree in ms. The two are always sent together. */
  onPetalChange: (open: number, stepMs: number) => void;
  onLedChange: (r: number, g: number) => void;
  onStop: () => void;
  disabled?: boolean;
}

const stateIcons: Record<string, typeof AlertTriangle> = {
  danger: AlertTriangle,
  relax: Leaf,
  idle: Moon,
  alert: Eye,
  calm: Wind,
  breathe: Heart,
};

export function SuePanel({
  deviceName,
  onStateChange,
  onPetalChange,
  onLedChange,
  onStop,
  disabled = false,
}: SuePanelProps) {
  const t = useT();
  const [currentState, setCurrentState] = useState<string>("idle");
  const [open, setOpen] = useState(80);
  const [stepMs, setStepMs] = useState(20);
  const [ledR, setLedR] = useState(0);
  const [ledG, setLedG] = useState(0);

  const handleStateSelect = (stateId: string) => {
    setCurrentState(stateId);
    onStateChange(stateId);
    // Update LED preview based on state preset
    const preset = SUE_STATE_PRESETS.find((p) => p.id === stateId);
    if (preset) {
      setLedR(preset.ledR);
      setLedG(preset.ledG);
    }
  };

  // The pad and the two sliders are views of the same pair of numbers.
  const setPetal = (nextOpen: number, nextStep: number) => {
    if (nextOpen === open && nextStep === stepMs) return;
    setOpen(nextOpen);
    setStepMs(nextStep);
    onPetalChange(nextOpen, nextStep);
  };
  // The firmware maps 0 to 100 % onto 50 to 130 degrees.
  const servoAngle = Math.round(50 + (80 * open) / 100);

  const handleLedChange = (r: number, g: number) => {
    setLedR(r);
    setLedG(g);
    onLedChange(r, g);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
          <Flower2 className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-foreground">{t("Petals and light")}</h3>
          <p className="text-xs text-muted-foreground">{t("One servo opens every petal")}</p>
        </div>
      </div>

      {/* State Presets */}
      <div className="space-y-3">
        <span className="text-sm font-medium text-foreground">{t("State Presets")}</span>
        <div className="grid grid-cols-3 gap-2">
          {SUE_STATE_PRESETS.map((preset) => {
            const Icon = stateIcons[preset.id] || Flower2;
            const isActive = currentState === preset.id;

            return (
              <motion.button
                key={preset.id}
                onClick={() => handleStateSelect(preset.id)}
                disabled={disabled}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className={cn(
                  "flex flex-col items-center justify-center rounded-lg border p-3 transition-colors",
                  isActive
                    ? "border-primary bg-primary/10"
                    : "border-border bg-card/50 hover:border-border/80 hover:bg-muted/50",
                  disabled && "cursor-not-allowed opacity-50"
                )}
              >
                <Icon
                  className={cn(
                    "h-5 w-5",
                    isActive ? "text-primary" : "text-muted-foreground"
                  )}
                />
                <span
                  className={cn(
                    "mt-1.5 text-xs font-medium",
                    isActive ? "text-primary" : "text-foreground"
                  )}
                >
                  {t(preset.name)}
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Fine Control */}
      <div className="rounded-xl border border-border bg-card/50 p-4 space-y-4">
        <span className="block text-sm font-medium text-foreground">{t("Fine Control")}</span>

        {/* Petal pad: both numbers in one drag */}
        <XYPad
          label={t("Petal Pad")}
          x={open}
          y={stepMs}
          xMin={0}
          xMax={100}
          yMin={2}
          yMax={120}
          invertY
          xEnds={[t("Closed"), t("Open")]}
          yEnds={[t("Slow"), t("Fast")]}
          readout={`${open}% · ${stepMs} ${t("ms/deg")}`}
          centred={false}
          throttleMs={50}
          size={180}
          onChange={setPetal}
          disabled={disabled}
        />
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t("Across sets how far the petals open. Up and down sets how fast they move. Both go out together and stay where you let go.")}
        </p>

        {/* Petal opening */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">{t("Petal Opening")}</span>
            <span className="text-xs tabular-nums text-muted-foreground">
              {open}% · {t("Servo")} {servoAngle}°
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={open}
            onChange={(e) => setPetal(parseInt(e.target.value), stepMs)}
            disabled={disabled}
            aria-label={t("Petal Opening")}
            className="w-full"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{t("Closed")} (0%)</span>
            <span>{t("Open")} (100%)</span>
          </div>
        </div>

        {/* Step Speed */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">{t("Step Speed")}</span>
            <span className="text-xs tabular-nums text-muted-foreground">
              {stepMs} {t("ms/deg")}
            </span>
          </div>
          <input
            type="range"
            min={2}
            max={120}
            value={stepMs}
            onChange={(e) => setPetal(open, parseInt(e.target.value))}
            disabled={disabled}
            aria-label={t("Step Speed")}
            className="w-full"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{t("Fast")} (2)</span>
            <span>{t("Slow")} (120)</span>
          </div>
        </div>

        {/* LED Control */}
        <div className="space-y-2">
          <span className="text-xs text-muted-foreground">{t("LED Control")}</span>
          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs text-destructive">{t("Red LED")}</span>
                <span className="font-mono text-xs text-muted-foreground">{ledR}</span>
              </div>
              <input
                type="range"
                min={0}
                max={255}
                value={ledR}
                onChange={(e) => handleLedChange(parseInt(e.target.value), ledG)}
                disabled={disabled}
                className="w-full"
              />
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs text-primary">{t("Green LED")}</span>
                <span className="font-mono text-xs text-muted-foreground">{ledG}</span>
              </div>
              <input
                type="range"
                min={0}
                max={255}
                value={ledG}
                onChange={(e) => handleLedChange(ledR, parseInt(e.target.value))}
                disabled={disabled}
                className="w-full"
              />
            </div>
          </div>
          {/* LED Preview */}
          <div
            className="h-4 w-full rounded-full transition-colors"
            style={{
              background: `linear-gradient(90deg, rgb(${ledR}, ${ledG}, 0), rgb(${ledR}, ${ledG}, 0))`,
              boxShadow:
                ledR > 0 || ledG > 0
                  ? `0 0 20px rgba(${ledR}, ${ledG}, 0, 0.5)`
                  : "none",
            }}
          />
        </div>
      </div>

      {/* Emergency Stop */}
      <button
        onClick={onStop}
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
