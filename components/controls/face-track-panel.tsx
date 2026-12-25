"use client";

import { useT } from "@/components/lang";
import { useState } from "react";
import { motion } from "framer-motion";
import { ScanFace, Square, Target, Settings2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { XYPad } from "./xy-pad";

interface FaceTrackPanelProps {
  deviceName: string;
  onServoChange: (servoId: number, panAngle: number, tiltAngle: number) => void;
  onTrackingToggle: (enabled: boolean) => void;
  onStop: () => void;
  facePosition?: { x: number; y: number } | null;
  isTracking?: boolean;
  disabled?: boolean;
}

export function FaceTrackPanel({
  deviceName,
  onServoChange,
  onTrackingToggle,
  onStop,
  facePosition = null,
  isTracking = false,
  disabled = false,
}: FaceTrackPanelProps) {
  const t = useT();
  const [servoPairs, setServoPairs] = useState([
    { id: 1, pan: 90, tilt: 130 },
    { id: 2, pan: 90, tilt: 130 },
    { id: 3, pan: 90, tilt: 130 },
    { id: 4, pan: 90, tilt: 130 },
  ]);
  const [selectedServo, setSelectedServo] = useState(1);
  const [trackingEnabled, setTrackingEnabled] = useState(true);

  const handleServoChange = (servoId: number, pan: number, tilt: number) => {
    setServoPairs((prev) =>
      prev.map((s) => (s.id === servoId ? { ...s, pan, tilt } : s))
    );
    onServoChange(servoId, pan, tilt);
  };

  const handleXYChange = (x: number, y: number) => {
    // Map -255 to 255 range to 0 to 180 degrees
    const pan = Math.round(((x + 255) / 510) * 180);
    const tilt = Math.round(((y + 255) / 510) * 180);
    // Taking hold of the pad takes over from tracking.
    if (trackingEnabled) handleTrackingToggle();
    handleServoChange(selectedServo, pan, tilt);
  };

  const handleTrackingToggle = () => {
    const newState = !trackingEnabled;
    setTrackingEnabled(newState);
    onTrackingToggle(newState);
  };

  const currentServo = servoPairs.find((s) => s.id === selectedServo);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <ScanFace className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">{t("Petal servos")}</h3>
            <p className="text-xs text-muted-foreground">{t("Four pan and tilt pairs")}</p>
          </div>
        </div>

        {/* Tracking Toggle */}
        <button
          onClick={handleTrackingToggle}
          disabled={disabled}
          className={cn(
            "flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
            trackingEnabled
              ? "bg-primary text-white glow-destructive"
              : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
          )}
        >
          <Target className={cn("h-3.5 w-3.5", trackingEnabled && "animate-pulse")} />
          {t(trackingEnabled ? "Tracking ON" : "Manual")}
        </button>
      </div>

      {/* Face Position Indicator */}
      {trackingEnabled && isTracking && facePosition && (
        <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">{t("Face Detected")}</span>
            <span className="font-mono text-primary">
              X: {Math.round(facePosition.x * 100)}% Y: {Math.round(facePosition.y * 100)}%
            </span>
          </div>
        </div>
      )}

      {/* Servo Selection */}
      <div className="space-y-3">
        <span className="text-sm font-medium text-foreground">{t("Select Servo Pair")}</span>
        <div className="grid grid-cols-4 gap-2">
          {servoPairs.map((servo) => (
            <motion.button
              key={servo.id}
              onClick={() => setSelectedServo(servo.id)}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className={cn(
                "flex flex-col items-center rounded-lg border p-3 transition-colors",
                selectedServo === servo.id
                  ? "border-primary bg-primary/10"
                  : "border-border bg-card/50 hover:border-border/80"
              )}
            >
              <span
                className={cn(
                  "text-sm font-medium",
                  selectedServo === servo.id ? "text-primary" : "text-foreground"
                )}
              >
                #{servo.id}
              </span>
              <span className="mt-1 text-[10px] text-muted-foreground">
                {servo.pan}/{servo.tilt}
              </span>
            </motion.button>
          ))}
        </div>
      </div>

      {/* XY Control Pad */}
      <div className="rounded-xl border border-border bg-card/50 p-4">
        <div className="flex flex-col items-center">
          <XYPad
            label={`${t("Flower")} ${selectedServo}`}
            x={currentServo ? (currentServo.pan - 90) * (255 / 90) : 0}
            y={currentServo ? (currentServo.tilt - 90) * (255 / 90) : 0}
            onChange={handleXYChange}
            xLabel={t("Pan")}
            yLabel={t("Tilt")}
            size={180}
            disabled={disabled}
          />
        </div>

        {/* Current Angles Display */}
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div className="rounded-lg bg-muted/50 p-2 text-center">
            <span className="block text-xs text-muted-foreground">{t("Pan Angle")}</span>
            <span className="text-lg font-mono text-foreground">{currentServo?.pan || 90}</span>
          </div>
          <div className="rounded-lg bg-muted/50 p-2 text-center">
            <span className="block text-xs text-muted-foreground">{t("Tilt Angle")}</span>
            <span className="text-lg font-mono text-foreground">{currentServo?.tilt || 130}</span>
          </div>
        </div>
      </div>

      {/* All Servos Overview */}
      <div className="rounded-xl border border-border bg-card/50 p-4">
        <div className="flex items-center gap-2 mb-3">
          <Settings2 className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium text-foreground">{t("All Servos Status")}</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {servoPairs.map((servo) => (
            <div
              key={servo.id}
              className={cn(
                "flex items-center justify-between rounded-lg p-2",
                selectedServo === servo.id ? "bg-primary/10" : "bg-muted/30"
              )}
            >
              <span className="text-xs text-muted-foreground">{t("Flower")} {servo.id}</span>
              <span className="font-mono text-xs text-foreground">
                P:{servo.pan} T:{servo.tilt}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Emergency Stop */}
      <button
        onClick={() => {
          setTrackingEnabled(false);
          setServoPairs((prev) => prev.map((s) => ({ ...s, pan: 90, tilt: 130 })));
          onStop();
        }}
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
