"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { PoseId } from "@/components/twin/view";
import { pads } from "@/lib/content/home";
import { FaceTrackNode } from "@/lib/garden/nodes";
import { getSim } from "@/lib/garden/sim";
import { useLang } from "@/components/lang";

type Tab = (typeof pads.tabs)[number]["id"];
type XY = { x: number; y: number };

export const PAD_POSE: Record<Tab, PoseId> = { petal: "padPetal", gaze: "padEye", head: "padFace", motor: "padMotor" };

const CENTRE: XY = { x: 0.5, y: 0.5 };
/** The lotus at rest: 82 % open, 28 ms a degree. */
const START: Record<Tab, XY> = { petal: { x: 0.82, y: (120 - 28) / 118 }, gaze: CENTRE, head: CENTRE, motor: CENTRE };
/** Below this the dashboard treats a motor axis as zero: 20 of 255. */
const DEAD = 20 / 255;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const signed = (v: number) => (v > 0 ? `+${v}` : String(v));

/** What each pad stands for, in the units the node receives. */
const read = {
  petal: (p: XY) => ({ open: Math.round(p.x * 100), speed: Math.round(120 - p.y * 118) }),
  gaze: (p: XY) => ({ x: Math.round((p.x - 0.5) * 200), y: Math.round((0.5 - p.y) * 200) }),
  head: (p: XY) => {
    const L = FaceTrackNode.LIMITS;
    return { pan: Math.round(L.panMin + p.x * (L.panMax - L.panMin)), tilt: Math.round(L.tiltMax - p.y * (L.tiltMax - L.tiltMin)) };
  },
  motor: (p: XY) => {
    const dir = (v: number) => (Math.abs(v) < DEAD ? 0 : Math.sign(v));
    return { m1: dir(p.x * 2 - 1), m2: dir(p.y * 2 - 1) };
  },
};

const words = {
  open: { zh: "开合", en: "Open" },
  pace: { zh: "步速", en: "Pace" },
  perDeg: { zh: "毫秒/度", en: "ms/deg" },
  across: { zh: "左右", en: "Across" },
  up: { zh: "上下", en: "Up" },
  pan: { zh: "水平", en: "Pan" },
  tilt: { zh: "俯仰", en: "Tilt" },
  dir: [
    { zh: "反转，合拢", en: "reverse, closing" },
    { zh: "停", en: "stopped" },
    { zh: "正转，张开", en: "forward, opening" },
  ],
  m1: { zh: "电机 1", en: "Motor 1" },
  m2: { zh: "电机 2", en: "Motor 2" },
};

/**
 * The four pads of the exhibition dashboard, wired to the virtual nodes with the same
 * addresses, ranges and release behaviour as python_host/ui/templates/index.html.
 */
export function PadsDemo({ onPose }: { onPose: (pose: PoseId) => void }) {
  const { t } = useLang();
  const [tab, setTab] = useState<Tab>("petal");
  const [pos, setPos] = useState(START);
  const [manual, setManual] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const sent = useRef({ at: 0, m1: 0, m2: 0 });
  const held = useRef<Set<Tab>>(new Set());
  const def = pads.tabs.find((p) => p.id === tab)!;

  /** Gives every node the pads took back to the mood and to face tracking. */
  const handBack = () => {
    const sim = getSim();
    for (const id of held.current) {
      if (id === "petal") sim.release("sue_1");
      if (id === "gaze") sim.send("sue_1", "/track/auto", [1]);
      if (id === "head") {
        sim.send("face_track_1", "/track/auto", [1]);
        sim.release("face_track_1");
      }
      if (id === "motor") {
        sim.send("F7OWER_00", "/motor1", [0, 255]);
        sim.send("F7OWER_00", "/motor2", [0, 255]);
        sim.release("F7OWER_00");
      }
    }
    held.current.clear();
    setManual(false);
  };
  const back = useRef(handBack);
  back.current = handBack;

  // Scrolling away from the card ends manual control, so the rest of the page behaves as before.
  useEffect(() => {
    const el = card.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting && held.current.size) back.current();
    });
    io.observe(el);
    return () => {
      io.disconnect();
      back.current();
    };
  }, []);

  const pick = (id: Tab) => {
    handBack();
    setTab(id);
    setPos((p) => ({ ...p, gaze: CENTRE, motor: CENTRE }));
    onPose(PAD_POSE[id]);
  };

  const grab = () => {
    const sim = getSim();
    if (held.current.has(tab)) return;
    held.current.add(tab);
    if (tab === "petal") sim.hold("sue_1");
    if (tab === "head") {
      // Touching the pad is the switch: tracking stops and the hand takes over.
      sim.hold("face_track_1");
      sim.send("face_track_1", "/track/auto", [0]);
      setManual(true);
    }
    if (tab === "motor") {
      sim.hold("F7OWER_00");
      sim.send("F7OWER_00", "/auto", [0]);
      sent.current.m1 = sent.current.m2 = 0;
    }
  };

  const push = (p: XY, force = false) => {
    const sim = getSim();
    const now = performance.now();
    if (tab === "motor") {
      // Only a change of direction is worth a message.
      const { m1, m2 } = read.motor(p);
      if (m1 !== sent.current.m1) sim.send("F7OWER_00", "/motor1", [m1, 255]);
      if (m2 !== sent.current.m2) sim.send("F7OWER_00", "/motor2", [m2, 255]);
      sent.current.m1 = m1;
      sent.current.m2 = m2;
      return;
    }
    if (!force && now - sent.current.at < 50) return;
    sent.current.at = now;
    if (tab === "petal") {
      const v = read.petal(p);
      sim.send("sue_1", "/open", [v.open]);
      sim.send("sue_1", "/speed", [v.speed]);
    } else if (tab === "gaze") {
      const v = read.gaze(p);
      sim.send("sue_1", "/eye/look", [v.x, -v.y]);
    } else {
      const v = read.head(p);
      for (let i = 1; i <= 4; i++) sim.send("face_track_1", `/flower${i}`, [v.pan, v.tilt]);
    }
  };

  const move = (p: XY) => {
    grab();
    setPos((all) => ({ ...all, [tab]: p }));
    push(p);
  };
  const release = () => {
    if (tab === "gaze" || tab === "motor") {
      // Speed and gaze let go; positions stay where they were put.
      setPos((all) => ({ ...all, [tab]: CENTRE }));
      push(CENTRE, true);
    } else push(pos[tab], true);
  };

  const p = pos[tab];
  let now: string;
  if (tab === "petal") {
    const v = read.petal(p);
    now = `${t(words.open)} ${v.open}% · ${t(words.pace)} ${v.speed} ${t(words.perDeg)}`;
  } else if (tab === "gaze") {
    const v = read.gaze(p);
    now = `${t(words.across)} ${signed(v.x)} · ${t(words.up)} ${signed(v.y)}`;
  } else if (tab === "head") {
    const v = read.head(p);
    now = `${t(words.pan)} ${v.pan}° · ${t(words.tilt)} ${v.tilt}°`;
  } else {
    const v = read.motor(p);
    now = `${t(words.m1)} ${t(words.dir[v.m1 + 1])} · ${t(words.m2)} ${t(words.dir[v.m2 + 1])}`;
  }

  return (
    <div className="pads" ref={card}>
      <div className="seg" role="tablist" aria-label={t(pads.kicker)}>
        {pads.tabs.map((x) => (
          <button key={x.id} role="tab" aria-selected={tab === x.id} onClick={() => pick(x.id)}>
            {t(x.label)}
          </button>
        ))}
      </div>
      <div className="pads-body" role="tabpanel">
        <Pad value={p} label={`${t(def.label)}: ${now}`} xLabel={t(def.x)} yLabel={t(def.y)} dead={tab === "motor" ? DEAD : 0} cross={tab !== "petal"} onMove={move} onRelease={release} />
        <div className="pads-text">
          <code>{def.node}</code>
          <output>{now}</output>
          <p>{t(def.hint)}</p>
          <p className="pads-release">{t(def.release)}</p>
          {tab === "head" && manual && (
            <button className="btn btn-line btn-small" onClick={handBack}>{t(pads.resume)}</button>
          )}
        </div>
      </div>
    </div>
  );
}

function Pad({ value, label, xLabel, yLabel, dead, cross, onMove, onRelease }: { value: XY; label: string; xLabel: string; yLabel: string; dead: number; cross: boolean; onMove: (p: XY) => void; onRelease: () => void }) {
  const [down, setDown] = useState(false);
  const at = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: clamp01((e.clientX - r.left) / r.width), y: clamp01(1 - (e.clientY - r.top) / r.height) };
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (!d) return;
    e.preventDefault();
    onMove({ x: clamp01(value.x + d[0] * 0.05), y: clamp01(value.y + d[1] * 0.05) });
  };
  return (
    <div
      className="pad"
      data-down={down || undefined}
      tabIndex={0}
      role="group"
      aria-roledescription="2D pad"
      aria-label={label}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDown(true);
        onMove(at(e));
      }}
      onPointerMove={(e) => down && onMove(at(e))}
      onPointerUp={() => {
        setDown(false);
        onRelease();
      }}
      onPointerCancel={() => {
        setDown(false);
        onRelease();
      }}
      onKeyDown={key}
      onKeyUp={(e) => e.key.startsWith("Arrow") && onRelease()}
    >
      {cross && <i className="pad-cross" />}
      {dead > 0 && <i className="pad-dead" style={{ inset: `0 ${50 - dead * 50}%` }} />}
      {dead > 0 && <i className="pad-dead" style={{ inset: `${50 - dead * 50}% 0` }} />}
      <span className="pad-x">{xLabel}</span>
      <span className="pad-y">{yLabel}</span>
      <i className="pad-thumb" style={{ left: `${value.x * 100}%`, top: `${(1 - value.y) * 100}%` }} />
    </div>
  );
}
