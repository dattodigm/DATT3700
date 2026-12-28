"use client";

import { emotionNames, pool, states } from "@/lib/content/home";
import { HUMAN_EMOTIONS } from "@/lib/garden/reactor";
import { useLang } from "@/components/lang";
import { useSim } from "./use-sim";

const words = {
  pan: { zh: "水平", en: "Pan" },
  tilt: { zh: "俯仰", en: "Tilt" },
  open: { zh: "花瓣张开", en: "Petals open" },
  step: { zh: "每一度用时", en: "Per degree" },
  speed: { zh: "电机转速", en: "Motor drive" },
  motion: { zh: "当前动作", en: "Motion" },
};
const motions = {
  zh: ["停", "轻摆", "快转", "颤动", "加速", "缓停", "脉冲启动"],
  en: ["Still", "Sway", "Spin", "Tremble", "Accelerate", "Brake", "Pulse"],
};

function Readout({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="readout">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SpecimenReadout({ kind }: { kind: "servo" | "petal" | "motor" }) {
  const { lang, t } = useLang();
  const v = useSim(
    (s) => ({
      pan: Math.round(s.nodes.face_track_1.pan[0]),
      tilt: Math.round(s.nodes.face_track_1.tilt[0]),
      gear: Math.round(s.nodes.F7OWER_00.open[0] * 100),
      open: Math.round(s.nodes.sue_1.openness * 100),
      step: s.nodes.sue_1.stepMs,
      speed: Math.round((Math.abs(s.nodes.F7OWER_kait.speed) / 255) * 100),
      mode: s.nodes.F7OWER_kait.mode,
    }),
    { pan: 90, tilt: 130, gear: 82, open: 82, step: 28, speed: 0, mode: 0 },
  );
  if (kind === "servo") return <Readout rows={[[t(words.pan), `${v.pan}°`], [t(words.tilt), `${v.tilt}°`], [t(words.open), `${v.gear}%`]]} />;
  if (kind === "petal") return <Readout rows={[[t(words.open), `${v.open}%`], [t(words.step), `${v.step} ms`]]} />;
  const running = v.speed > 0 && v.mode === 0 ? { zh: "匀速", en: "Steady" }[lang] : motions[lang][v.mode];
  return <Readout rows={[[t(words.speed), `${v.speed}%`], [t(words.motion), running]]} />;
}

/** Square-root scale: a held smile fills its pool to about 12, but the lines sit between 1 and 2. */
const fill = (score: number) => Math.min(1, Math.sqrt(score / 20));
const STATES = ["BLOOM", "ALERT", "SOOTHE"] as const;

/** Live view of the reactor: what it sees, the pool levels, and the commands that leave. */
export function EmotionPool() {
  const { t } = useLang();
  const v = useSim(
    (s) => ({
      face: !!s.face,
      top: HUMAN_EMOTIONS.map((e) => [e, Math.round(s.scores[e] * 100)] as const).sort((a, b) => b[1] - a[1])[0],
      pool: STATES.map((k) => Math.round(s.reactor.scores[k] * 50) / 50),
      state: s.reactor.current,
      enter: s.reactor.config.enterTh,
      burst: s.reactor.config.enterTh * s.reactor.config.burstEnterMult,
    }),
    { face: false, top: ["neutral", 66] as const, pool: [0, 0, 0], state: "REST" as keyof typeof states, enter: 1.8, burst: 1.296 },
    100,
  );
  const log = useSim((s) => s.log.slice(0, 5).map((m) => ({ id: m.id, target: m.target as string, text: [m.address, ...m.args].join(" ") })), [], 200);
  return (
    <div className="pool">
      <p className="pool-sees">
        <span>{t(pool.sees)}</span>
        <strong>{v.face ? `${t(emotionNames[v.top[0]])} ${v.top[1]}%` : t(pool.nobody)}</strong>
        <span>{t(pool.stateNow)}</span>
        <strong data-state={v.state}>{t(states[v.state])}</strong>
      </p>
      <h3>{t(pool.level)}</h3>
      <div className="pool-bars">
        {STATES.map((k, i) => (
          <div key={k} className="pool-row" data-state={k} data-on={v.state === k || undefined}>
            <span>{t(states[k])}</span>
            <div className="pool-track">
              <i style={{ transform: `scaleX(${fill(v.pool[i])})` }} />
              <b style={{ left: `${fill(k === "SOOTHE" ? v.enter : v.burst) * 100}%` }} />
            </div>
            <output>{v.pool[i].toFixed(1)}</output>
          </div>
        ))}
      </div>
      <h3>{t(pool.osc)}</h3>
      <ol className="osc">
        {log.map((m) => (
          <li key={m.id}>
            <span>{m.target}</span>
            <code>{m.text}</code>
          </li>
        ))}
      </ol>
    </div>
  );
}
