"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { pool, states } from "@/lib/content/home";
import { PERSONALITIES, personalityConfig, simulate, type FlowerState, type Personality, type ReactorConfig, type Sample, type Span } from "@/lib/garden/reactor";
import { getSim } from "@/lib/garden/sim";
import { useLang } from "@/components/lang";

/** The scripted visitor: a calm face, a six second smile, a calm face again. */
const SMILE_FROM = 9;
const SMILE_TO = 15;
const END = 48;
const CALM = { emotion: "neutral", confidence: 0.7 } as const;
const SMILE = { emotion: "happy", confidence: 0.8 } as const;
const SCRIPT = [
  { until: SMILE_FROM, face: CALM },
  { until: SMILE_TO, face: SMILE },
  { until: END, face: CALM },
];

const secs = (v: number) => String(Math.round(v * 10) / 10);

function run(cfg: ReactorConfig) {
  const { samples, spans } = simulate(cfg, SCRIPT);
  const bloom = spans.find((s) => s.state === "BLOOM" && s.from >= SMILE_FROM) ?? null;
  return { samples, spans, bloom, cut: !!bloom && bloom.to > END - 0.01 };
}

/** The chapter's headline is the result of the run, so it changes with the sliders. */
export function PoolLab() {
  const { t } = useLang();
  const [cfg, setCfg] = useState(() => personalityConfig("balanced"));
  const touched = useRef(false);
  const data = useMemo(() => run(cfg), [cfg]);

  // The garden beside the card takes on the same temperament, once the reader has changed something.
  useEffect(() => {
    if (touched.current) getSim().reactor.configure(cfg);
  }, [cfg]);

  const change = (patch: Partial<ReactorConfig>) => {
    touched.current = true;
    setCfg((c) => {
      const next = { ...c, ...patch };
      // The exit line can never sit above the enter line, as on the host.
      if (patch.enterTh !== undefined) next.exitTh = Math.min(next.exitTh, next.enterTh);
      if (patch.exitTh !== undefined) next.exitTh = Math.min(patch.exitTh, next.enterTh);
      return next;
    });
  };
  const pick = (id: Personality) => {
    touched.current = true;
    setCfg(personalityConfig(id));
  };
  const who = (Object.keys(PERSONALITIES) as Personality[]).find((id) => {
    const p = PERSONALITIES[id];
    return p.decay === cfg.decay && p.enterTh === cfg.enterTh && p.exitTh === cfg.exitTh && p.shockScale === cfg.shockScale;
  });

  const burst = cfg.enterTh * cfg.burstEnterMult;
  const title = !data.bloom ? t(pool.never) : t(data.cut ? pool.over : pool.title).replace("{n}", secs(data.bloom.to - data.bloom.from));

  return (
    <>
      <h2 aria-live="polite">{title}</h2>
      <p>{t(pool.body)}</p>
      <p className="formula">{t(pool.formula).replace("{d}", cfg.decay.toFixed(2))}</p>
      <PoolChart samples={data.samples} spans={data.spans} bloom={data.bloom} enter={burst} exit={cfg.exitTh} />
      <div className="lab">
        <div className="seg" role="group" aria-label={t(pool.personality)}>
          {(Object.keys(PERSONALITIES) as Personality[]).map((id) => (
            <button key={id} aria-pressed={who === id} onClick={() => pick(id)}>
              {t(pool.personalities[id])}
            </button>
          ))}
        </div>
        <label className="slider">
          <span>{t(pool.sliders.decay)}</span>
          <output>{Math.round(cfg.decay * 100)}%</output>
          <input type="range" min={0.8} max={0.94} step={0.01} value={cfg.decay} onChange={(e) => change({ decay: Number(e.target.value) })} />
        </label>
        <label className="slider">
          <span>{t(pool.sliders.enter)}</span>
          <output>{cfg.enterTh.toFixed(2)}</output>
          <input type="range" min={1.2} max={2.6} step={0.05} value={cfg.enterTh} onChange={(e) => change({ enterTh: Number(e.target.value) })} />
        </label>
        <label className="slider">
          <span>{t(pool.sliders.exit)}</span>
          <output>{cfg.exitTh.toFixed(2)}</output>
          <input type="range" min={0.6} max={2.6} step={0.05} value={cfg.exitTh} onChange={(e) => change({ exitTh: Number(e.target.value) })} />
        </label>
      </div>
      <p className="small">{t(pool.enterNote).replace("{v}", burst.toFixed(2))}</p>
      <p className="small">{t(pool.note)}</p>
    </>
  );
}

/* ------------------------------------------------------------------ The chart */

const LO = 0.5;
const HI = 40;
const TICKS = [1, 3, 10, 30];
const RIBBON = 20;
const Y = { seesLabel: 12, sees: 18, top: 56, bottom: 236, stateLabel: 256, state: 262, axis: 300 };
const HEIGHT = 308;

const FILL: Record<FlowerState, string> = { BLOOM: "var(--bloom)", ALERT: "var(--alert)", SOOTHE: "var(--soothe)", REST: "var(--chart-idle)" };
const ON_FILL: Record<FlowerState, string> = { BLOOM: "var(--ink)", ALERT: "#fff", SOOTHE: "#fff", REST: "var(--ink)" };

/** Rough width of a label, for deciding whether it fits inside a block. */
const textWidth = (s: string, px: number) => [...s].reduce((w, ch) => w + (ch.charCodeAt(0) > 0x2e7f ? px : px * 0.58), 0);

function PoolChart({ samples, spans, bloom, enter, exit }: { samples: Sample[]; spans: Span[]; bloom: Span | null; enter: number; exit: number }) {
  const { t } = useLang();
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(560);
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const left = 30;
  const right = 6;
  const pw = W - left - right;
  const x = (s: number) => left + (s / END) * pw;
  const y = (v: number) => Y.bottom - (Math.log(Math.min(HI, Math.max(LO, v)) / LO) / Math.log(HI / LO)) * (Y.bottom - Y.top);
  const path = (key: "BLOOM" | "SOOTHE") => `M${x(0).toFixed(1)} ${y(0).toFixed(1)}` + samples.map((s) => `L${x(s.t).toFixed(1)} ${y(s.scores[key]).toFixed(1)}`).join("");
  const peak = samples.reduce((a, b) => (b.scores.BLOOM > a.scores.BLOOM ? b : a));
  const step = W < 420 ? 12 : 6;
  const sees = [
    { from: 0, to: SMILE_FROM, labels: [t(pool.chart.calm)], smile: false },
    { from: SMILE_FROM, to: SMILE_TO, labels: [t(pool.chart.smile), t(pool.chart.smileShort)], smile: true },
    { from: SMILE_TO, to: END, labels: [t(pool.chart.calm)], smile: false },
  ];

  const point = at === null ? null : samples[at];
  const seek = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const s = ((e.clientX - r.left - left) / pw) * END;
    setAt(Math.min(samples.length - 1, Math.max(0, Math.round(s / 0.6) - 1)));
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const move = { ArrowLeft: -1, ArrowRight: 1, PageUp: -10, PageDown: 10 }[e.key];
    if (e.key === "Home") setAt(0);
    else if (e.key === "End") setAt(samples.length - 1);
    else if (move) setAt((i) => Math.min(samples.length - 1, Math.max(0, (i ?? 0) + move)));
    else return;
    e.preventDefault();
  };
  const sawAt = (s: number) => (s > SMILE_FROM && s <= SMILE_TO ? t(pool.chart.smiling) : t(pool.chart.calm));

  // Labels for the two lines keep clear of each other however close the sliders bring them.
  const enterY = y(enter);
  const exitY = Math.max(y(exit), enterY + 0.01);
  const bandW = bloom ? x(bloom.to) - x(bloom.from) : 0;
  const bandLabel = bloom ? `${t(states.BLOOM)} ${secs(bloom.to - bloom.from)} ${t(pool.chart.seconds)}` : "";

  return (
    <figure className="chart">
      <figcaption>
        <span className="chart-tag">{t(pool.chart.simulated)}</span>
        <span className="chart-key" data-k="bloom">{t(pool.chart.bloomPool)}</span>
        <span className="chart-key" data-k="soothe">{t(pool.chart.soothePool)}</span>
        <span className="chart-axis">{t(pool.chart.axis)}</span>
      </figcaption>
      <div ref={box} className="chart-box" tabIndex={0} role="group" aria-label={t(pool.chart.alt)} onKeyDown={key} onFocus={() => setAt((i) => i ?? Math.round(SMILE_FROM / 0.6))} onBlur={() => setAt(null)}>
        <svg width={W} height={HEIGHT} viewBox={`0 0 ${W} ${HEIGHT}`} onPointerMove={seek} onPointerDown={seek} onPointerLeave={() => setAt(null)} aria-hidden>
          <text className="chart-title" x={left} y={Y.seesLabel}>{t(pool.chart.sees)}</text>
          {sees.map((s) => {
            const w = x(s.to) - x(s.from) - 2;
            // The longest wording that fits inside the bar.
            const label = s.labels.find((l) => textWidth(l, 11.5) + 12 < w);
            return (
              <g key={s.from}>
                <rect x={x(s.from) + 1} y={Y.sees} width={w} height={RIBBON} rx={4} fill={s.smile ? "var(--bloom)" : "var(--chart-idle)"} />
                {label && (
                  <text className="chart-in" x={x(s.from) + 7} y={Y.sees + 14}>{label}</text>
                )}
              </g>
            );
          })}

          {TICKS.map((v) => (
            <g key={v}>
              <line className="chart-grid" x1={left} x2={W - right} y1={y(v)} y2={y(v)} />
              <text className="chart-tick" x={left - 6} y={y(v) + 3.5} textAnchor="end">{v}</text>
            </g>
          ))}
          <line className="chart-grid" x1={left} x2={W - right} y1={Y.bottom} y2={Y.bottom} />
          {[SMILE_FROM, SMILE_TO].map((s) => (
            <line key={s} className="chart-grid" x1={x(s)} x2={x(s)} y1={Y.sees + RIBBON} y2={Y.bottom} />
          ))}
          {bloom && <rect x={x(bloom.from)} y={Y.top} width={bandW} height={Y.bottom - Y.top} fill="var(--bloom)" opacity={0.1} />}

          <line className="chart-ref" x1={left} x2={W - right} y1={enterY} y2={enterY} />
          <line className="chart-ref" x1={left} x2={W - right} y1={exitY} y2={exitY} />
          <text className="chart-ref-label" x={W - right - 2} y={enterY - 5} textAnchor="end">{t(pool.chart.enter)} {enter.toFixed(2)}</text>
          <text className="chart-ref-label" x={W - right - 2} y={exitY + 13} textAnchor="end">{t(pool.chart.exit)} {exit.toFixed(2)}</text>

          <path className="chart-line" d={path("SOOTHE")} stroke="var(--soothe)" />
          <path className="chart-line" d={path("BLOOM")} stroke="var(--bloom)" />
          <circle cx={x(peak.t)} cy={y(peak.scores.BLOOM)} r={4} fill="var(--bloom)" stroke="var(--paper)" strokeWidth={2} />
          <text className="chart-label" x={x(peak.t) + 8} y={y(peak.scores.BLOOM) + 4}>{peak.scores.BLOOM.toFixed(1)}</text>
          {bloom && (
            <text className="chart-label chart-strong" x={x(bloom.from) + (bandW > textWidth(bandLabel, 12.5) + 10 ? 6 : bandW + 6)} y={Y.top + 15}>{bandLabel}</text>
          )}

          <text className="chart-title" x={left} y={Y.stateLabel}>{t(pool.chart.state)}</text>
          {spans.map((s) => {
            const w = x(s.to) - x(s.from) - 2;
            const label = t(states[s.state]);
            return w < 1 ? null : (
              <g key={s.from}>
                <rect x={x(s.from) + 1} y={Y.state} width={w} height={RIBBON} rx={Math.min(4, w / 2)} fill={FILL[s.state]} />
                {textWidth(label, 11.5) + 12 < w && (
                  <text className="chart-in" x={x(s.from) + 8} y={Y.state + 14} fill={ON_FILL[s.state]}>{label}</text>
                )}
              </g>
            );
          })}
          {Array.from({ length: Math.floor(END / step) + 1 }, (_, i) => i * step).map((s) => (
            <text key={s} className="chart-tick" x={x(s)} y={Y.axis} textAnchor={s === 0 ? "start" : s === END ? "end" : "middle"}>
              {s}{s === END ? ` ${t(pool.chart.seconds)}` : ""}
            </text>
          ))}

          {point && <line className="chart-cross" x1={x(point.t)} x2={x(point.t)} y1={Y.sees} y2={Y.state + RIBBON} />}
          {point && <circle cx={x(point.t)} cy={y(point.scores.BLOOM)} r={4} fill="var(--bloom)" stroke="var(--paper)" strokeWidth={2} />}
          {point && <circle cx={x(point.t)} cy={y(point.scores.SOOTHE)} r={4} fill="var(--soothe)" stroke="var(--paper)" strokeWidth={2} />}
        </svg>
        {point && (
          <dl className="chart-tip" style={x(point.t) > W * 0.58 ? { right: W - x(point.t) + 12 } : { left: x(point.t) + 12 }}>
            <div><dt>{secs(point.t)} {t(pool.chart.seconds)}</dt><dd>{sawAt(point.t)}</dd></div>
            <div data-k="bloom"><dt>{t(pool.chart.bloomPool)}</dt><dd>{point.scores.BLOOM.toFixed(2)}</dd></div>
            <div data-k="soothe"><dt>{t(pool.chart.soothePool)}</dt><dd>{point.scores.SOOTHE.toFixed(2)}</dd></div>
            <div><dt>{t(pool.chart.state)}</dt><dd>{t(states[point.state])}</dd></div>
          </dl>
        )}
      </div>
      <table className="sr-only">
        <caption>{t(pool.chart.alt)}</caption>
        <thead>
          <tr>
            <th>{t(pool.chart.seconds)}</th>
            <th>{t(pool.chart.sees)}</th>
            <th>{t(pool.chart.bloomPool)}</th>
            <th>{t(pool.chart.soothePool)}</th>
            <th>{t(pool.chart.state)}</th>
          </tr>
        </thead>
        <tbody>
          {samples.filter((_, i) => i % 2 === 1).map((s) => (
            <tr key={s.t}>
              <td>{secs(s.t)}</td>
              <td>{sawAt(s.t)}</td>
              <td>{s.scores.BLOOM.toFixed(2)}</td>
              <td>{s.scores.SOOTHE.toFixed(2)}</td>
              <td>{t(states[s.state])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
