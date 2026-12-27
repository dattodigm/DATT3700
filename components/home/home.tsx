"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Component, Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { view, type PoseId } from "@/components/twin/view";
import { chapters, clips, credits, design, facts, LINKS, pads, pool, screens, specimens, speeds, timeline, timelineIntro, ui, visitors, type Stage } from "@/lib/content/home";
import { getSim } from "@/lib/garden/sim";
import { useLang } from "@/components/lang";
import { SiteHeader } from "@/components/site-header";
import { FigBuilt, FigDraft, FigEnergy, FigLoop, Ideas, Legend } from "./diagrams";
import { Dock } from "./dock";
import { Clip, MediaDialog, Photo, type Overlay } from "./media";
import { PadsDemo } from "./pads";
import { PoolLab } from "./pool-lab";
import { Rail, ScrollCue } from "./rail";
import { EmotionPool, SpecimenReadout } from "./readouts";
import { LotusScreen, MemoryBars } from "./screens";
import { Speeds } from "./speeds";
import { useStoryScroll } from "./use-story-scroll";

const TwinScene = dynamic(() => import("@/components/twin/scene"), { ssr: false });

const SPECIMEN_PHOTO = {
  sentivora: "/media/06_sentivora_gallery.webp",
  luminroot: "/media/04_hand_interaction.webp",
  velcryn: "/media/05_velcryn_lure_top.webp",
};

const HOTSPOTS: { id: string; at: [number, number, number] }[] = [
  { id: "sentivora", at: [0.2, 4.35, -0.3] },
  { id: "luminroot", at: [-1.85, 3.3, 0.3] },
  { id: "velcryn", at: [1.8, 1.95, 0.55] },
];

class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function hasWebgl() {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

const two = (n: number) => String(n).padStart(2, "0");

/**
 * A part of the timeline where a stage opens up to explain how something works. The card
 * pops up as it arrives and steps off to the side once read, so the garden beside it can
 * go on growing. The slot keeps the card's place and is what the scroll driver measures.
 */
function Pop({ pose, id, size = "wide", className, children }: { pose: PoseId; id?: string; size?: "wide" | "fig" | "plain"; className?: string; children: ReactNode }) {
  const width = size === "fig" ? " card-fig" : size === "wide" ? " card-wide" : "";
  return (
    <div className="beat pop" id={id} data-chapter={id ? true : undefined} data-pose={pose}>
      <div className="pop-slot" data-pop="">
        <article className={`card${width}${className ? ` ${className}` : ""}`}>{children}</article>
      </div>
    </div>
  );
}

export function Home() {
  const { t, lang } = useLang();
  const root = useRef<HTMLDivElement>(null);
  const { covered, chapter, reach, moved } = useStoryScroll(root);
  const [scene, setScene] = useState<"wait" | "loading" | "ready" | "none">("wait");
  const [explore, setExplore] = useState(false);
  const [apart, setApart] = useState(false);
  const [padPose, setPadPose] = useState<PoseId>("padPetal");
  useEffect(() => {
    view.exploreApart = explore && apart;
  }, [explore, apart]);
  const [overlay, setOverlay] = useState<Overlay | null>(null);

  useEffect(() => setScene(hasWebgl() ? "loading" : "none"), []);

  // The 3D scene drives the simulation. Without it a plain ticker keeps the page's own demos alive.
  useEffect(() => {
    if (scene !== "none") return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      getSim().tick((now - last) / 1000);
      last = now;
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [scene]);

  // The flowers watch the pointer wherever it is on the page.
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const x = e.clientX / window.innerWidth;
      const y = e.clientY / window.innerHeight;
      view.px = x * 2 - 1;
      view.py = 1 - y * 2;
      getSim().pointer(x, y);
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
    };
  }, []);

  useEffect(() => {
    if (!explore) return;
    document.documentElement.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => e.key === "Escape" && setExplore(false);
    window.addEventListener("keydown", key);
    return () => {
      document.documentElement.style.overflow = "";
      window.removeEventListener("keydown", key);
    };
  }, [explore]);

  const go = useCallback((id: string) => {
    setExplore(false);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => {
      if (id === "top") window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
      else document.getElementById(id)?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    });
  }, []);

  const image = (src: string, label: string) => setOverlay({ kind: "image", src, label });
  const film = () => setOverlay({ kind: "video", src: "/media/film.mp4", poster: "/media/film.jpg", label: "The Garden's Response, YES!! Year End Showcase 2026", sound: true });
  const side = (i: number) => (i % 2 ? "beat beat-right" : "beat");
  // A stop inside the timeline is named after the timeline and itself.
  const at = chapters[chapter];
  const parent = at.sub ? chapters.slice(0, chapter).reverse().find((c) => !c.sub)! : at;

  /** What a stage of the timeline opens up to explain, in reading order. */
  const principles = (stage: number) => {
    switch (stage) {
      case 0:
        return (
          <Pop pose="timeline" size="fig">
            <p className="kicker">{t(design.kicker)}</p>
            <h2>{t(design.title)}</h2>
            <p>{t(design.intro)}</p>
            <Legend />
            <FigLoop />
          </Pop>
        );
      case 4:
        return (
          <>
            <Pop pose="pool" size="fig">
              <p className="kicker">{t(design.kicker)}</p>
              <h2>{t(design.marchTitle)}</h2>
              <FigEnergy />
            </Pop>
            <Pop pose="pool" size="fig">
              <p className="kicker">{t(design.kicker)}</p>
              <FigDraft />
            </Pop>
            <Pop pose="pool" id="pool">
              <p className="kicker">{t(pool.kicker)}</p>
              <PoolLab />
            </Pop>
            <Pop pose="pool">
              <p className="kicker">{t(pool.live)}</p>
              <p>{t(pool.liveBody)}</p>
              <EmotionPool />
              <p className="small">{t(pool.liveNote)}</p>
            </Pop>
            <Pop pose="pool">
              <p className="kicker">{t(pool.kicker)}</p>
              <h2>{t(pool.mechTitle)}</h2>
              <p>{t(pool.mechBody)}</p>
              <table className="grid-table">
                <thead>
                  <tr>
                    {pool.mechHead[lang].map((h) => (
                      <th key={h} scope="col">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pool.mechanisms.map((m, i) => (
                    <tr key={i}>
                      <th scope="row">{t(m.name)}</th>
                      <td data-h={pool.mechHead[lang][1]}>{t(m.how)}</td>
                      <td data-h={pool.mechHead[lang][2]}>{t(m.looks)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Pop>
          </>
        );
      case 5:
        return (
          <>
            {/* One card on a wide screen. On a phone the pad is its own card and stays at the bottom, so the flower it moves stays in view. */}
            <Pop pose={padPose} id="pads" className="pads-card">
              <div className="pads-intro">
                <p className="kicker">{t(pads.kicker)}</p>
                <h2>{t(pads.title)}</h2>
                <p>{t(pads.body)}</p>
                <p className="rule">{t(pads.rule)}</p>
              </div>
              <div className="pads-track">
                <div className="pads-panel">
                  <PadsDemo onPose={setPadPose} />
                </div>
              </div>
            </Pop>
            <Pop pose="padFace" size="plain">
              <p className="kicker">{t(pads.kicker)}</p>
              <h2>{t(pads.touchesTitle)}</h2>
              <ul className="touches">
                {pads.touches.map((x, i) => (
                  <li key={i}>
                    <strong>{t(x.name)}</strong>
                    <span>{t(x.text)}</span>
                  </li>
                ))}
              </ul>
              <p className="small">{t(pads.note)}</p>
              <Link className="btn" href="/console">{t(ui.console)}</Link>
            </Pop>
          </>
        );
      case 6:
        return (
          <>
            <Pop pose="lotusEye" id="screens">
              <p className="kicker">{t(screens.kicker)}</p>
              <h2>{t(screens.title)}</h2>
              <p>{t(screens.body)}</p>
              <div className="screen-block">
                <LotusScreen />
                <ScreenFacts of={screens.lotus} />
              </div>
              <MemoryBars />
            </Pop>
            <Pop pose="eye" size="plain">
              <p className="kicker">{t(screens.kicker)}</p>
              <ScreenFacts of={screens.senti} />
              <p className="small">{t(screens.credit)}</p>
              <p>{t(screens.eyeseed)}</p>
              <p className="links">
                <a href={LINKS.eyeseed}>EyeSeed</a>
                <a href={LINKS.gc9d01}>{t(screens.driver)}</a>
              </p>
            </Pop>
            <Pop pose="speeds">
              <p className="kicker">{t(speeds.kicker)}</p>
              <h2>{t(speeds.title)}</h2>
              <p>{t(speeds.body)}</p>
              <Speeds />
              <p className="small">{t(speeds.note)}</p>
            </Pop>
          </>
        );
      case 7:
        return (
          <>
            <Pop pose="timeline" id="design" size="fig">
              <p className="kicker">{t(design.kicker)}</p>
              <h2>{t(design.builtTitle)}</h2>
              <Legend />
              <FigBuilt />
            </Pop>
            <Pop pose="timeline" size="fig">
              <p className="kicker">{t(design.kicker)}</p>
              <Ideas />
            </Pop>
          </>
        );
      default:
        return null;
    }
  };

  const head = (s: Stage) => (
    <article className="card">
      <p className="kicker">{two(s.stage + 1)} / {two(timeline.length)}<span>{t(s.when)}</span></p>
      <h3>{t(s.title)}</h3>
      <p>{t(s.text)}</p>
      {s.more && <p className="aside">{t(s.more)}</p>}
      {s.tries && (
        <ol className="tries">
          {s.tries.map((x, i) => (
            <li key={i} data-kept={i === s.tries!.length - 1 || undefined}>
              <strong>{t(x.name)}</strong>
              <span>{t(x.text)}</span>
            </li>
          ))}
        </ol>
      )}
      {s.links && (
        <p className="links">
          {s.links.map(([label, href]) => (
            <a key={href} href={href}>{label}</a>
          ))}
        </p>
      )}
      {s.image && <Photo src={s.image.src} alt={t(s.image.alt)} onOpen={() => image(s.image!.src, t(s.image!.alt))} />}
    </article>
  );

  return (
    <div className="home" ref={root} data-explore={explore || undefined}>
      <div className="stage" aria-hidden={!explore}>
        {scene !== "none" && scene !== "wait" && (
          <SceneBoundary onError={() => setScene("none")}>
            <TwinScene
              explore={explore}
              lang={lang}
              hotspots={explore ? HOTSPOTS.map((h) => ({ ...h, label: specimens.find((s) => s.id === h.id)!.name })) : []}
              onHotspot={go}
              paused={covered && !explore}
              onReady={() => setScene("ready")}
              onScreen={() => go("show")}
              screenLabel={t(ui.toShow)}
            />
          </SceneBoundary>
        )}
        {scene === "none" && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="stage-fallback" src="/media/02_installation_mid.webp" alt="" />
        )}
        {(scene === "wait" || scene === "loading") && <p className="stage-loading">{t(ui.loading)}</p>}
      </div>

      <SiteHeader
        fixed
        status={
          chapter > 0 && !explore ? (
            <>
              <b>{two(chapters.slice(0, chapter + 1).filter((c) => !c.sub).length)}</b>
              {at.sub ? `${t(parent.label)} · ${t(at.label)}` : t(at.label)}
            </>
          ) : undefined
        }
      />
      {!explore && <Rail current={chapter} reach={reach} hint={!moved} onGo={go} />}

      {explore && (
        <div className="explore-bar">
          <button className="btn" onClick={() => setExplore(false)}>{t(ui.exitExplore)}</button>
          <button className="btn btn-line" aria-pressed={apart} onClick={() => setApart(!apart)}>{t(apart ? ui.together : ui.apart)}</button>
        </div>
      )}

      <main inert={explore}>
        <section className="hero" id="top" data-chapter data-pose="hero">
          <div className="hero-text">
            <p className="kicker">{t(ui.kicker)}</p>
            <h1>The Garden&rsquo;s Response</h1>
            <p className="hero-lead">{t(ui.lead)}</p>
            <p className="hero-intro">{t(scene === "none" ? ui.noWebgl : ui.intro)}</p>
            <div className="actions">
              <button className="btn" onClick={film}>{t(ui.film)}</button>
              {scene !== "none" && <button className="btn btn-line" onClick={() => setExplore(true)}>{t(ui.explore)}</button>}
            </div>
            <dl className="facts">
              {facts.map((f) => (
                <div key={f.n + f.label.en}>
                  <dt>{f.n}</dt>
                  <dd>{t(f.label)}</dd>
                </div>
              ))}
            </dl>
            <ScrollCue onGo={() => go("show")} />
          </div>
        </section>

        <section className="beat beat-low beat-right" id="show" data-chapter data-pose="visitors">
          <article className="card">
            <p className="kicker">YES!! Year End Showcase<span>2026</span></p>
            <h2>{t(visitors.title)}</h2>
            <p>{t(visitors.body)}</p>
            <button className="btn" onClick={film}>{t(ui.film)}</button>
          </article>
        </section>

        <section className="cover" data-cover aria-label={t(visitors.title)}>
          <div className="wall">
            <div className="clips">
              {clips.map((c, i) => (
                <Clip
                  key={c.id}
                  id={c.id}
                  label={t(c.label)}
                  index={i + 1}
                  wide={c.wide}
                  onOpen={() => setOverlay({ kind: "video", src: `/media/clip_${c.id}.mp4`, poster: `/media/clip_${c.id}.jpg`, label: t(c.label), loop: true })}
                />
              ))}
            </div>
          </div>
        </section>

        {specimens.map((s, i) => (
          <Fragment key={s.id}>
            <section className={side(i)} id={s.id} data-chapter data-pose={s.id}>
              <article className="card">
                <p className="kicker">{t(ui.specimen)} {two(i + 1)}<code>{s.node}</code></p>
                <h2 className="binomial">{s.name}</h2>
                <p className="card-label">{t(s.label)}</p>
                <SpecimenReadout kind={s.readout} />
                <Photo src={SPECIMEN_PHOTO[s.id]} alt={s.name} onOpen={() => image(SPECIMEN_PHOTO[s.id], s.name)} />
              </article>
            </section>
            <section className={side(i)} data-pose={`${s.id}X`}>
              <article className="card">
                <p className="kicker">{t(ui.anatomy)} {two(i + 1)}<span>{s.name}</span></p>
                <p>{t(s.build)}</p>
                <ol className="parts">
                  {s.parts.map((p, k) => (
                    <li key={k}>
                      <b>{two(k + 1)}</b>
                      <strong>{t(p.name)}</strong>
                      <span>{t(p.note)}</span>
                    </li>
                  ))}
                </ol>
                <p className="small">{t(ui.anatomyNote)}</p>
              </article>
            </section>
          </Fragment>
        ))}

        {/* The timeline is the spine of the second half. A stage tells its part of the story; where it turned on an idea, that idea opens up beside the garden. */}
        <section className="story" id="story" data-chapter data-story aria-label={t(timelineIntro.title)}>
          <div className="beat" data-pose="timeline">
            <article className="card story-intro">
              <p className="kicker">README v1 → v3<span>2026</span></p>
              <h2>{t(timelineIntro.title)}</h2>
              <p>{t(timelineIntro.body)}</p>
            </article>
          </div>
          {timeline.map((s) => (
            <Fragment key={s.stage}>
              <div className="beat" data-pose="timeline" data-stage={s.stage}>
                {head(s)}
              </div>
              {principles(s.stage)}
            </Fragment>
          ))}
        </section>

        <section className="beat end" id="credits" data-chapter data-pose="end">
          <article className="card">
            <p className="kicker">/console<span>OSC</span></p>
            <h2>{t(credits.consoleTitle)}</h2>
            <p>{t(credits.consoleBody)}</p>
            <Link className="btn" href="/console">{t(ui.console)}</Link>
          </article>
          <article className="card">
            <p className="kicker">DATT 3700<span>York University</span></p>
            <h2>{t(credits.title)}</h2>
            <p className="team">{credits.team}</p>
            <p>{t(credits.role)}</p>
            <p className="links">
              <a href={LINKS.repo}>{t(credits.repo)}</a>
              <a href={LINKS.eyeseed}>EyeSeed</a>
              <a href={LINKS.showcase}>{t(credits.showcase)}</a>
            </p>
            <p className="small">{t(credits.thanks)}</p>
            <p className="small">{t(credits.meta)}</p>
          </article>
        </section>
      </main>

      <Dock hidden={(covered && !explore) || !!overlay} />
      <MediaDialog item={overlay} onClose={() => setOverlay(null)} />
    </div>
  );
}

/** One screen: its name and chip, then what was hard, what was done and what came on top. */
function ScreenFacts({ of }: { of: typeof screens.lotus }) {
  const { t } = useLang();
  return (
    <div className="screen-facts">
      <h3>
        {t(of.name)}
        <code>{of.chip}</code>
      </h3>
      <dl>
        <div>
          <dt>{t(screens.rows.hard)}</dt>
          <dd>{t(of.hard)}</dd>
        </div>
        <div>
          <dt>{t(screens.rows.did)}</dt>
          <dd>{t(of.did)}</dd>
        </div>
        <div>
          <dt>{t(screens.rows.plus)}</dt>
          <dd>{t(of.plus)}</dd>
        </div>
      </dl>
    </div>
  );
}
