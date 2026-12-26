"use client";

import { Fragment, type ReactNode } from "react";
import { design } from "@/lib/content/home";
import { useLang } from "@/components/lang";

type BoxData = (typeof design.loop.steps)[number];

function Box({ b, wide, className }: { b: BoxData; wide?: boolean; className?: string }) {
  const { t } = useLang();
  return (
    <div className={className ? `dg-box ${className}` : "dg-box"} data-kind={b.kind} data-wide={wide || undefined}>
      <b>{t(b.title)}</b>
      {b.lines?.map((l, i) => (
        <span key={i}>{t(l)}</span>
      ))}
    </div>
  );
}

/** An arrow. In a row it points right, in a column down; a label rides beside it. */
const To = ({ label, className }: { label?: string; className?: string }) => (
  <i className={className ? `dg-to ${className}` : "dg-to"} aria-hidden={!label}>
    {label && <span>{label}</span>}
  </i>
);

const chain = (boxes: BoxData[]) =>
  boxes.map((b, i) => (
    <Fragment key={i}>
      {i > 0 && <To />}
      <Box b={b} />
    </Fragment>
  ));

function Fig({ fig, title, note, children }: { fig: string; title: string; note?: string; children: ReactNode }) {
  return (
    <figure className="fig">
      <header>
        <span>{fig}</span>
        <h3>{title}</h3>
      </header>
      {children}
      {note && <figcaption>{note}</figcaption>}
    </figure>
  );
}

const Loop = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path d="M13.5 8a5.5 5.5 0 1 1-1.9-4.2M13.6 1.6v3.2h-3.2" />
  </svg>
);

/**
 * Four figures redrawn from the flowcharts of the design phase, and the vocabulary that
 * came with them. Each sits at its own stage of the timeline. Drawn in HTML so the boxes
 * reflow on a phone and the text stays text.
 */
export function Legend() {
  const { t } = useLang();
  return (
    <p className="dg-legend">
      <i className="dg-box" data-kind="ghost" aria-hidden />
      {t(design.ghost)}
    </p>
  );
}

/** Fig. 1: the loop of the first sketch. */
export function FigLoop() {
  const { t } = useLang();
  const d = design.loop;
  return (
    <Fig fig={t(d.fig)} title={t(d.title)} note={t(d.caption)}>
      <div className="dg">
        <div className="dg-row">{chain(d.steps)}</div>
        <p className="dg-back">
          <span>
            <Loop />
            {t(d.back)}
          </span>
        </p>
      </div>
    </Fig>
  );
}

/** Fig. 2: the leaky pool as it was drawn in March. */
export function FigEnergy() {
  const { t } = useLang();
  const d = design.energy;
  return (
    <Fig fig={t(d.fig)} title={t(d.title)} note={t(d.caption)}>
      <div className="dg dg-energy">
        <Box b={d.input} />
        <To />
        <Box b={d.add} />
        <To />
        <Box b={d.pool} className="dg-pool" />
        <To className="dg-out" />
        <Box b={d.out} className="dg-outbox" />
        <To className="dg-leak-to" />
        <Box b={d.leak} className="dg-leak" />
      </div>
    </Fig>
  );
}

/** Fig. 3: fast and slow brain, with the branches that were never built dashed. */
export function FigDraft() {
  const { t } = useLang();
  const d = design.draft;
  return (
    <Fig fig={t(d.fig)} title={t(d.title)} note={t(d.caption)}>
      <div className="dg dg-col">
        <div className="dg-pair">
          <div className="dg-group" data-kind="ghost">
            <header>{t(d.slow)}</header>
            <div className="dg-col">{chain(d.slowBoxes)}</div>
          </div>
          <div className="dg-group">
            <header>{t(d.fast)}</header>
            <div className="dg-col">
              {chain(d.fastBoxes)}
              <To />
              <div className="dg-split">
                {d.fastSide.map((b, i) => (
                  <Box b={b} key={i} />
                ))}
              </div>
            </div>
          </div>
        </div>
        <i className="dg-join" aria-hidden />
        {chain([d.arbiter, d.lan, d.nodes])}
      </div>
    </Fig>
  );
}

/** Fig. 4: what ran at the show, drawn from the code. */
export function FigBuilt() {
  const { t } = useLang();
  const d = design.built;
  return (
    <Fig fig={t(d.fig)} title={t(d.title)}>
      <div className="dg dg-col">
        <div className="dg-row dg-keep">
          <Box b={d.visitor} />
          <To />
          <Box b={d.camera} />
        </div>
        <To />
        <div className="dg-group">
          <header>{t(d.host)}</header>
          {d.lanes.map((lane, i) => (
            <div className="dg-lane" key={i}>
              <span>{t(lane.name)}</span>
              <div className="dg-row">
                {lane.boxes.map((b, k) => (
                  <Fragment key={k}>
                    {k > 0 && <To />}
                    <Box b={b} wide={lane.boxes.length === 1} />
                  </Fragment>
                ))}
              </div>
            </div>
          ))}
          <To />
          <Box b={d.arbiter} wide />
        </div>
        <To label={t(d.wire)} />
        <div className="dg-group">
          <header>{t(d.nodesTitle)}</header>
          <div className="dg-nodes">
            {d.nodes.map((b, i) => (
              <Box b={b} key={i} />
            ))}
            {d.species.map(([name, n]) => (
              <em key={name} style={{ gridColumn: `span ${n}` }}>{name}</em>
            ))}
          </div>
        </div>
        <p className="dg-back dg-back-plain">
          <span>
            <Loop />
            {t(d.loop)}
          </span>
        </p>
      </div>
    </Fig>
  );
}

/** The cybernetics of the design notes against what was built, and the readings made afterwards. */
export function Ideas() {
  const { t, lang } = useLang();
  const d = design.ideas;
  return (
    <div className="ideas">
      <h2>{t(d.title)}</h2>
      <p>{t(d.intro)}</p>
      <table>
        <thead>
          <tr>
            {d.head[lang].map((h) => (
              <th key={h} scope="col">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {d.rows.map((r, i) => (
            <tr key={i}>
              <th scope="row">{t(r.name)}</th>
              <td data-h={d.head[lang][1]}>{t(r.quote)}</td>
              <td data-h={d.head[lang][2]}>{t(r.built)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <aside>
        <h4>{t(d.after.title)}</h4>
        <p>{t(d.after.body)}</p>
      </aside>
    </div>
  );
}
