"use client";

import { useEffect, useRef, useState } from "react";
import { emotions, states, ui } from "@/lib/content/home";
import type { HumanEmotion } from "@/lib/garden/reactor";
import { getSim } from "@/lib/garden/sim";
import { startWebcam, stopWebcam, webcamStream } from "@/lib/garden/webcam";
import { useLang } from "@/components/lang";
import { useSim } from "./use-sim";

/** Eyebrows, eyes and mouth in a 24px box. */
const FACES: Partial<Record<HumanEmotion, string>> = {
  happy: "M7 9.5v.6M17 9.5v.6M6.5 14c1.6 3.6 9.4 3.6 11 0",
  surprise: "M6.2 6.6l2.2-.8M15.6 5.8l2.2.8M7.5 9.8v.8M16.5 9.8v.8M12 13.6a2.3 2.7 0 1 0 .01 0",
  angry: "M5.8 6.8l4 1.8M18.2 6.8l-4 1.8M8 11v.6M16 11v.6M8.5 16.8c2-1.6 5-1.6 7 0",
  sad: "M6 8.6l3.2-1.6M18 8.6l-3.2-1.6M7.8 11v.6M16.2 11v.6M7.6 17.6c2-3 6.8-3 8.8 0",
};

type Cam = "off" | "loading" | "on" | "denied" | "failed";

export function Dock({ hidden }: { hidden: boolean }) {
  const { t } = useLang();
  const { state, held } = useSim((s) => ({ state: s.reactor.current, held: s.inputSource === "pointer" ? s.expression : null }), {
    state: "REST" as keyof typeof states,
    held: null as HumanEmotion | null,
  });
  const [cam, setCam] = useState<Cam>("off");
  const preview = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (cam === "on" && preview.current) {
      preview.current.srcObject = webcamStream();
      void preview.current.play().catch(() => {});
    }
  }, [cam]);
  useEffect(() => () => stopWebcam(), []);

  const toggleCam = async () => {
    if (cam === "loading") return;
    if (cam === "on") {
      stopWebcam();
      setCam("off");
      return;
    }
    setCam("loading");
    try {
      await startWebcam();
      setCam("on");
    } catch (e) {
      setCam(e instanceof DOMException && (e.name === "NotAllowedError" || e.name === "SecurityError") ? "denied" : "failed");
    }
  };

  const note = cam === "denied" ? t(ui.camDenied) : cam === "failed" ? t(ui.camFailed) : cam === "loading" || cam === "on" ? t(ui.camPrivacy) : null;

  return (
    <aside className="dock" data-hidden={hidden || undefined} inert={hidden} aria-label={t(ui.dockLabel)}>
      {(note || cam === "on") && (
        <div className="dock-cam" role="status">
          {cam === "on" && <video ref={preview} muted playsInline />}
          <p>{note}</p>
        </div>
      )}
      <div className="dock-bar">
        <p className="dock-state" data-state={state} aria-live="polite">
          <svg className="dock-sun" viewBox="0 0 34 34" aria-hidden>
            <g stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
              {Array.from({ length: 10 }, (_, i) => (
                <path key={i} d="M17 5.4V1.8" transform={`rotate(${i * 36} 17 17)`} />
              ))}
            </g>
            <circle cx="17" cy="17" r="8" fill="currentColor" />
          </svg>
          {t(states[state])}
        </p>
        <div className="dock-keys">
          {emotions.map((e) => (
            <button key={e.id} disabled={cam === "on"} aria-pressed={held === e.id} onClick={() => getSim().express(e.id)}>
              <svg viewBox="0 0 24 24" aria-hidden>
                <circle cx="12" cy="12" r="10.6" />
                <path d={FACES[e.id]} />
              </svg>
              {t(e.label)}
            </button>
          ))}
          <button disabled={cam === "on"} onClick={() => getSim().leave()}>
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M5 12h12M13 7.5l4.5 4.5-4.5 4.5" />
            </svg>
            {t(ui.leave)}
          </button>
          <button className="dock-camera" aria-pressed={cam === "on"} onClick={toggleCam}>
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M4 8h3l1.5-2.5h7L17 8h3v10.5H4zM12 10a3 3 0 1 0 .01 0" />
            </svg>
            {t(cam === "on" ? ui.camOff : cam === "loading" ? ui.camLoading : ui.camOn)}
          </button>
        </div>
      </div>
    </aside>
  );
}
