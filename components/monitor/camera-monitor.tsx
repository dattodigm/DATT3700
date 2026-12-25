"use client";

import { useT } from "@/components/lang";
import { useEffect, useRef } from "react";
import { Camera, CameraOff, Play, RefreshCw, Square } from "lucide-react";

interface CameraMonitorProps {
  cameras: number[];
  currentCamera: number;
  isRunning: boolean;
  isStarting?: boolean;
  error?: string | null;
  /** Browser camera in the simulated console. Without it the Flask MJPEG feed is shown. */
  stream: MediaStream | null;
  /** Tracked face, 0..1 in mirrored view. */
  face: { x: number; y: number } | null;
  simulated: boolean;
  onStart: (cameraIndex: number) => void;
  onStop: () => void;
  onRefreshCameras: () => void;
}

export function CameraMonitor({
  cameras,
  currentCamera,
  isRunning,
  isStarting = false,
  error,
  stream,
  face,
  simulated,
  onStart,
  onStop,
  onRefreshCameras,
}: CameraMonitorProps) {
  const t = useT();
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = video.current;
    if (!v || !stream) return;
    v.srcObject = stream;
    void v.play().catch(() => {});
  }, [stream, isRunning]);

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-medium">
          {isRunning ? <span className="h-2 w-2 animate-pulse-recording rounded-full bg-destructive" /> : <CameraOff className="h-4 w-4 text-muted-foreground" />}
          {t(simulated ? "Your camera" : "Host camera")}
        </div>
        {!simulated && (
          <div className="flex items-center gap-1">
            <select
              aria-label="Camera"
              value={currentCamera}
              onChange={(e) => onStart(Number(e.target.value))}
              className="rounded-lg bg-secondary px-2 py-1.5 text-xs text-secondary-foreground"
            >
              {cameras.map((c) => (
                <option key={c} value={c}>
                  Camera {c}
                </option>
              ))}
            </select>
            <button aria-label="Refresh cameras" onClick={onRefreshCameras} className="rounded-lg p-2 text-muted-foreground hover:bg-muted">
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="relative aspect-video bg-background">
        {isRunning && simulated && <video ref={video} muted playsInline className="h-full w-full -scale-x-100 object-cover" />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {isRunning && !simulated && <img src={`/video_feed?camera=${currentCamera}`} alt="Live camera feed" className="h-full w-full object-cover" />}
        {isRunning && simulated && face && (
          <span
            className="absolute h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary"
            style={{ left: `${face.x * 100}%`, top: `${face.y * 100}%` }}
          />
        )}
        {!isRunning && (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
            <Camera className="h-8 w-8 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              {t(error ?? (simulated ? "Let the flowers follow your face. Video is analysed in this browser and never uploaded." : "Camera is off"))}
            </p>
          </div>
        )}
      </div>

      <div className="border-t border-border p-3">
        <button
          onClick={() => (isRunning ? onStop() : onStart(currentCamera))}
          disabled={isStarting}
          className={`flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-opacity hover:opacity-90 disabled:opacity-60 ${
            isRunning ? "bg-destructive text-destructive-foreground" : "bg-secondary text-secondary-foreground"
          }`}
        >
          {isRunning ? <Square className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          {t(isRunning ? "Stop camera" : isStarting ? "Starting" : "Start camera")}
        </button>
      </div>
    </div>
  );
}
