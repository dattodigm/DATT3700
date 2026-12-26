"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ui } from "@/lib/content/home";
import { useLang } from "@/components/lang";

/** A muted loop that only downloads and plays while it is on screen. */
export function Clip({ id, label, index, wide, onOpen }: { id: string; label: string; index: number; wide?: boolean; onOpen: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) void v.play().catch(() => {});
      else v.pause();
    }, { threshold: 0.35 });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return (
    <figure className={wide ? "clip clip-wide" : "clip"}>
      <button onClick={onOpen} aria-label={label}>
        <video ref={ref} src={`/media/clip_${id}.mp4`} poster={`/media/clip_${id}.jpg`} muted loop playsInline preload="none" />
      </button>
      <figcaption><b>{String(index).padStart(2, "0")}</b>{label}</figcaption>
    </figure>
  );
}

export type Overlay = { kind: "video"; src: string; poster: string; label: string; loop?: boolean; sound?: boolean } | { kind: "image"; src: string; label: string };

/** Native dialog: focus trapping, Escape and the backdrop come with it. */
export function MediaDialog({ item, onClose }: { item: Overlay | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useLang();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (item && !d.open) d.showModal();
    if (!item && d.open) d.close();
  }, [item]);
  const video = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(false);
  useEffect(() => {
    const v = video.current;
    if (!v || item?.kind !== "video") return;
    setMuted(v.muted);
    // Some browsers refuse sound without a second tap. Start silent there; the sound button stays in view.
    v.play().catch((e: DOMException) => {
      if (e.name !== "NotAllowedError" || !v.isConnected) return;
      v.muted = true;
      void v.play().catch(() => {});
    });
  }, [item]);
  return (
    <dialog ref={ref} className="media-dialog" aria-label={item?.label} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      {item && (
        <figure>
          {item.kind === "video" ? (
            <video ref={video} src={item.src} poster={item.poster} controls muted={!item.sound} loop={item.loop} playsInline onVolumeChange={(e) => setMuted(e.currentTarget.muted)} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.src} alt={item.label} />
          )}
          <figcaption>
            <span>{item.label}</span>
            {item.kind === "video" && item.sound && (
              <button
                className="btn btn-line media-sound"
                onClick={() => {
                  const v = video.current;
                  if (!v) return;
                  v.muted = !v.muted;
                  if (!v.muted && v.volume === 0) v.volume = 1;
                  void v.play().catch(() => {});
                }}
              >
                {t(muted ? ui.soundOn : ui.soundOff)}
              </button>
            )}
            <button className="btn" onClick={onClose}>{t(ui.close)}</button>
          </figcaption>
        </figure>
      )}
    </dialog>
  );
}

export function Photo({ src, alt, onOpen, children }: { src: string; alt: string; onOpen: () => void; children?: ReactNode }) {
  return (
    <button className="photo" onClick={onOpen}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} loading="lazy" decoding="async" />
      {children}
    </button>
  );
}
