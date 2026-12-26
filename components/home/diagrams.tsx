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

function Fig({ fig, title, note, wide, children }: { fig: string; title: string; note?: string; wide?: boolean; children: ReactNode }) {
  return (
    <figure className="fig" data-wide={wide || undefined}>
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
 * The design chapter: four figures redrawn from the flowcharts of the design phase,
 * then the three turns and the vocabulary that came with them. Drawn in HTML so the
 * boxes reflow on a phone and the text stays text.
 */
export function DesignSheet() {
  const { t } = useLang();
  const d = design;
  return (
    <div className="sheet">
      <header className="sheet-head">
        <p className="kicker">{t(d.kicker)}</p>
        <h2>{t(d.title)}</h2>
        <p>{t(d.intro)}</p>
        <p className="dg-legend">
          <i className="dg-box" data-kind="ghost" aria-hidden />
          {t(d.ghost)}
        </p>
      </header>

      <div className="figs">
        <Fig fig={t(d.loop.fig)} title={t(d.loop.title)} note={t(d.loop.caption)}>
          <div className="dg">
            <div className="dg-row">{chain(d.loop.steps)}</div>
            <p className="dg-back">
              <span>
                <Loop />
                {t(d.loop.back)}
              </span>
            </p>
          </div>
        </Fig>

        <Fig fig={t(d.energy.fig)} title={t(d.energy.title)} note={t(d.energy.caption)}>
          <div className="dg dg-energy">
            <Box b={d.energy.input} />
            <To />
            <Box b={d.energy.add} />
            <To />
            <Box b={d.energy.pool} className="dg-pool" />
            <To className="dg-out" />
            <Box b={d.energy.out} className="dg-outbox" />
            <To className="dg-leak-to" />
            <Box b={d.energy.leak} className="dg-leak" />
          </div>
        </Fig>

        <Fig fig={t(d.draft.fig)} title={t(d.draft.title)} note={t(d.draft.caption)}>
          <div className="dg dg-col">
            <div className="dg-pair">
              <div className="dg-group" data-kind="ghost">
                <header>{t(d.draft.slow)}</header>
                <div className="dg-col">{chain(d.draft.slowBoxes)}</div>
              </div>
              <div className="dg-group">
                <header>{t(d.draft.fast)}</header>
                <div className="dg-col">
                  {chain(d.draft.fastBoxes)}
                  <To />
                  <div className="dg-split">
                    {d.draft.fastSide.map((b, i) => (
                      <Box b={b} key={i} />
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <i className="dg-join" aria-hidden />
            {chain([d.draft.arbiter, d.draft.lan, d.draft.nodes])}
          </div>
        </Fig>

        <Fig fig={t(d.built.fig)} title={t(d.built.title)}>
          <div className="dg dg-col">
            <div className="dg-row dg-keep">
              <Box b={d.built.visitor} />
              <To />
              <Box b={d.built.camera} />
            </div>
            <To />
            <div className="dg-group">
              <header>{t(d.built.host)}</header>
              {d.built.lanes.map((lane, i) => (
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
              <Box b={d.built.arbiter} wide />
            </div>
            <To label={t(d.built.wire)} />
            <div className="dg-group">
              <header>{t(d.built.nodesTitle)}</header>
              <div className="dg-nodes">
                {d.built.nodes.map((b, i) => (
                  <Box b={b} key={i} />
                ))}
                {d.built.species.map(([name, n]) => (
                  <em key={name} style={{ gridColumn: `span ${n}` }}>{name}</em>
                ))}
              </div>
            </div>
            <p className="dg-back dg-back-plain">
              <span>
                <Loop />
                {t(d.built.loop)}
              </span>
            </p>
          </div>
        </Fig>
      </div>

      <section className="turns">
        <h3>{t(d.turns.title)}</h3>
        <ol>
          {d.turns.list.map((x, i) => (
            <li key={i} data-kept={i === d.turns.list.length - 1 || undefined}>
              <b>{i + 1}</b>
              <strong>{t(x.name)}</strong>
              <p>{t(x.text)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="ideas">
        <h3>{t(d.ideas.title)}</h3>
        <p>{t(d.ideas.intro)}</p>
        <table>
          <thead>
            <tr>
              {t({ zh: d.ideas.head.zh.join("|"), en: d.ideas.head.en.join("|") }).split("|").map((h) => (
                <th key={h} scope="col">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {d.ideas.rows.map((r, i) => (
              <tr key={i}>
                <th scope="row">{t(r.name)}</th>
                <td>{t(r.quote)}</td>
                <td>{t(r.built)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <aside>
          <h4>{t(d.ideas.after.title)}</h4>
          <p>{t(d.ideas.after.body)}</p>
        </aside>
      </section>
    </div>
  );
}
