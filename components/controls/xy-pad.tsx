"use client";

import { useT } from "@/components/lang";
import { useRef, useState, useEffect } from "react";
import { motion } from "framer-motion";
import { cn, clamp } from "@/lib/utils";
import { Crosshair, RotateCcw } from "lucide-react";

interface XYPadProps {
  label: string;
  x: number;
  y: number;
  onChange: (x: number, y: number) => void;
  /** Called once when the pointer or arrow key lets go, after the last onChange. */
  onRelease?: () => void;
  xMin?: number;
  xMax?: number;
  yMin?: number;
  yMax?: number;
  xLabel?: string;
  yLabel?: string;
  /** Names for the two ends of an axis, low end first. They replace the -X and +X marks. */
  xEnds?: [string, string];
  yEnds?: [string, string];
  /** Replaces the two numbers in the header. */
  readout?: string;
  /** False when the middle of the pad is not a zero: hides the centre lines and the reset button. */
  centred?: boolean;
  /** Shades the band around zero in which the value counts as zero, as a share of the half range. */
  deadZone?: number;
  /** Shortest time between two onChange calls while dragging. */
  throttleMs?: number;
  size?: number;
  disabled?: boolean;
  className?: string;
  invertY?: boolean;
}

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

export function XYPad({
  label,
  x,
  y,
  onChange,
  onRelease,
  xMin = -255,
  xMax = 255,
  yMin = -255,
  yMax = 255,
  xLabel = "X",
  yLabel = "Y",
  xEnds,
  yEnds,
  readout,
  centred = true,
  deadZone = 0,
  throttleMs = 30,
  size = 200,
  disabled = false,
  className,
  invertY = false,
}: XYPadProps) {
  const t = useT();
  const padRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  // Pointer up and lost capture both arrive; the ref lets only the first one count.
  const dragging = useRef(false);
  // Handlers change between renders; the timer below has to reach the current ones.
  const latest = useRef({ onChange, onRelease });
  latest.current = { onChange, onRelease };
  const lastSent = useRef(0);
  const pending = useRef<[number, number] | null>(null);
  const timer = useRef<number | null>(null);

  const flush = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    const p = pending.current;
    pending.current = null;
    if (!p) return;
    lastSent.current = performance.now();
    latest.current.onChange(p[0], p[1]);
  };
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    []
  );

  /** Sends at most one value per interval, and always the last one. */
  const emit = (nx: number, ny: number, force = false) => {
    pending.current = [nx, ny];
    const wait = throttleMs - (performance.now() - lastSent.current);
    if (force || wait <= 0) flush();
    else if (timer.current === null) timer.current = window.setTimeout(flush, wait);
  };

  // Convert value to position (0-1)
  const xPos = (x - xMin) / (xMax - xMin);
  const yPos = invertY ? (y - yMin) / (yMax - yMin) : 1 - (y - yMin) / (yMax - yMin);

  const fromPointer = (e: React.PointerEvent, force = false) => {
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const ny = clamp((e.clientY - rect.top) / rect.height, 0, 1);
    emit(Math.round(nx * (xMax - xMin) + xMin), Math.round((invertY ? ny : 1 - ny) * (yMax - yMin) + yMin), force);
  };

  const release = () => {
    if (!dragging.current) return;
    dragging.current = false;
    setIsDragging(false);
    // The last position goes out first, so a release handler has the final word.
    flush();
    latest.current.onRelease?.();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = ARROWS[e.key];
    if (!step || disabled) return;
    e.preventDefault();
    const sy = invertY ? -step[1] : step[1];
    emit(
      Math.round(clamp(x + (step[0] * (xMax - xMin)) / 20, xMin, xMax)),
      Math.round(clamp(y + (sy * (yMax - yMin)) / 20, yMin, yMax)),
      true
    );
  };

  const handleReset = () => {
    onChange(Math.round((xMax + xMin) / 2), Math.round((yMax + yMin) / 2));
  };

  const [xLow, xHigh] = xEnds ?? [`-${xLabel}`, `+${xLabel}`];
  const [yLow, yHigh] = yEnds ?? [`-${yLabel}`, `+${yLabel}`];
  const end = "pointer-events-none absolute whitespace-nowrap text-[11px] text-muted-foreground";

  return (
    <div className={cn("space-y-3", className)}>
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-foreground">{label}</span>
        <div className="flex items-center gap-3">
          <span className={cn("text-xs tabular-nums text-muted-foreground", !readout && "font-mono")}>
            {readout ?? `${xLabel}: ${Math.round(x)} | ${yLabel}: ${Math.round(y)}`}
          </span>
          {centred && (
            <button
              onClick={handleReset}
              disabled={disabled}
              className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              title={t("Reset to center")}
              aria-label={t("Reset to center")}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* XY Pad */}
      <div
        ref={padRef}
        role="group"
        aria-label={`${label}: ${readout ?? `${xLabel} ${Math.round(x)}, ${yLabel} ${Math.round(y)}`}`}
        tabIndex={disabled ? -1 : 0}
        className={cn(
          "control-pad relative mx-auto my-6 cursor-crosshair select-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          disabled && "cursor-not-allowed opacity-50"
        )}
        style={{ width: size, height: size }}
        onPointerDown={(e) => {
          if (disabled) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          dragging.current = true;
          setIsDragging(true);
          fromPointer(e, true);
        }}
        onPointerMove={(e) => {
          if (dragging.current) fromPointer(e);
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onKeyDown={onKeyDown}
        onKeyUp={(e) => {
          if (ARROWS[e.key] && !disabled) latest.current.onRelease?.();
        }}
      >
        {/* Grid */}
        <div className="control-pad-grid" />

        {deadZone > 0 && (
          <>
            <div className="control-pad-dead" style={{ left: `${50 - deadZone * 50}%`, right: `${50 - deadZone * 50}%`, top: 0, bottom: 0 }} />
            <div className="control-pad-dead" style={{ top: `${50 - deadZone * 50}%`, bottom: `${50 - deadZone * 50}%`, left: 0, right: 0 }} />
          </>
        )}

        {/* Center lines */}
        {centred && (
          <>
            <div className="control-pad-center" />
            <div className="control-pad-center-h" />
          </>
        )}

        {/* Axis labels */}
        <span className={cn(end, "bottom-full left-1/2 mb-1 -translate-x-1/2")}>{yHigh}</span>
        <span className={cn(end, "left-1/2 top-full mt-1 -translate-x-1/2")}>{yLow}</span>
        <span className={cn(end, "right-full top-1/2 mr-1.5 -translate-y-1/2")}>{xLow}</span>
        <span className={cn(end, "left-full top-1/2 ml-1.5 -translate-y-1/2")}>{xHigh}</span>

        {/* Position indicator */}
        <motion.div
          className={cn("pointer-events-none absolute flex items-center justify-center", isDragging && "z-10")}
          style={{
            left: `${xPos * 100}%`,
            top: `${yPos * 100}%`,
            x: "-50%",
            y: "-50%",
          }}
          animate={{
            scale: isDragging ? 1.2 : 1,
          }}
          transition={{ duration: 0.1 }}
        >
          <div
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-full border-2 transition-colors",
              isDragging ? "border-primary bg-primary/20 shadow-lg shadow-primary/30" : "border-primary/50 bg-card/80"
            )}
          >
            <Crosshair className="h-4 w-4 text-primary" />
          </div>
        </motion.div>
      </div>
    </div>
  );
}
