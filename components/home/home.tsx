"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Component, Fragment, useCallback, useEffect, useState, type ReactNode } from "react";
import { POSES, view, type PoseId } from "@/components/twin/view";
import { clips, credits, facts, LINKS, specimens, system, timeline, timelineIntro, ui, visitors } from "@/lib/content/home";
import { getSim } from "@/lib/garden/sim";
import { Dock } from "./dock";
import { useLang } from "@/components/lang";
import { SiteHeader } from "@/components/site-header";
import { Clip, MediaDialog, Photo, type Overlay } from "./media";
import { EmotionPool, SpecimenReadout } from "./readouts";
import { useStoryScroll } from "./use-story-scroll";

const TwinScene = dynamic(() => import("@/components/twin/scene"), { ssr: false });

const SPECIMEN_PHOTO = {
  sentivora: "/media/06_sentivora_gallery.webp",
  luminroot: "/media/04_hand_interaction.webp",
  velcryn: "/media/05_velcryn_lure_top.webp",
};

const HOTSPOTS: { id: string; at: [number, number, number] }[] = [
  { id: "sentivora", at: [0.2, 2.75, -0.3] },
  { id: "luminroot", at: [-1.85, 2.35, 0.3] },
  { id: "velcryn", at: [1.8, 1.5, 0.55] },
];

/** The caption in the corner of the frame, as on a printed plate. */
const FIGS: Record<PoseId, string> = {
  hero: "Fig. 00 / The Garden's Response",
  sentivora: "Fig. 01 / Sentivora Bloom",
  sentivoraX: "Fig. 01a / Sentivora Bloom, anatomy",
  luminroot: "Fig. 02 / Luminroot Veil",
  luminrootX: "Fig. 02a / Luminroot Veil, anatomy",
  velcryn: "Fig. 03 / Velcryn Lure",
  velcrynX: "Fig. 03a / Velcryn Lure, anatomy",
  system: "Fig. 04 / Signal path",
  visitors: "Fig. 05 / Showcase",
  timeline: "Fig. 06 / Assembly",
  end: "Fig. 07 / Credits",
  console: "",
};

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

export function Home() {
  const { t, lang } = useLang();
  const { active, covered } = useStoryScroll();
  const [scene, setScene] = useState<"wait" | "loading" | "ready" | "none">("wait");
  const [explore, setExplore] = useState(false);
  const [apart, setApart] = useState(false);
  useEffect(() => {
    view.exploreApart = explore && apart;
  }, [explore, apart]);
  const [overlay, setOverlay] = useState<Overlay | null>(null);

  useEffect(() => setScene(hasWebgl() ? "loading" : "none"), []);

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

  const visit = useCallback((id: string) => {
    setExplore(false);
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }, []);

  const image = (src: string, label: string) => setOverlay({ kind: "image", src, label });
  const film = () => setOverlay({ kind: "video", src: "/media/film.mp4", poster: "/media/film.jpg", label: "The Garden's Response, YES!! Year End Showcase 2026", sound: true });

  const theme = explore ? "mist" : covered ? "ink" : POSES[active].theme;

  return (
    <div className="home" data-theme={theme} data-explore={explore || undefined}>
      <div className="stage" aria-hidden={!explore}>
        {scene !== "none" && scene !== "wait" && (
          <SceneBoundary onError={() => setScene("none")}>
            <TwinScene
              explore={explore}
              lang={lang}
              hotspots={explore ? HOTSPOTS.map((h) => ({ ...h, label: specimens.find((s) => s.id === h.id)!.name })) : []}
              onHotspot={visit}
              paused={covered && !explore}
              onReady={() => setScene("ready")}
            />
          </SceneBoundary>
        )}
        {scene === "none" && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="stage-fallback" src="/media/02_installation_mid.webp" alt="" />
        )}
        {(scene === "wait" || scene === "loading") && <p className="stage-loading">{t(ui.loading)}</p>}
      </div>

      <div className="frame" aria-hidden>
        <span className="frame-side">DATT 3700 · York University · YES!! Year End Showcase 2026</span>
        <span className="frame-fig">{explore ? "Free view" : FIGS[active]}</span>
      </div>

      <SiteHeader fixed />

      {explore && (
        <div className="explore-bar">
          <button className="btn" onClick={() => setExplore(false)}>{t(ui.exitExplore)}</button>
          <button className="btn btn-line" aria-pressed={apart} onClick={() => setApart(!apart)}>{t(apart ? ui.together : ui.apart)}</button>
        </div>
      )}

      <main id="top" inert={explore}>
        <section className="hero" data-pose="hero">
          <div className="hero-text">
            <p className="kicker"><b>Fig. 00</b>{t(ui.kicker)}</p>
            <h1>The<br />Garden&rsquo;s<br />Response</h1>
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
            <p className="hero-meta">{t(ui.meta)}</p>
          </div>
        </section>

        {specimens.map((s, i) => (
          <Fragment key={s.id}>
            <section className={i % 2 ? "beat beat-right" : "beat"} data-pose={s.id}>
              <article className="plate" id={s.id}>
                <header className="plate-head"><span>{t(ui.specimen)} 0{i + 1}</span><span>{s.node}</span></header>
                <h2 className="binomial">{s.name}</h2>
                <p className="plate-label">{t(s.label)}</p>
                <SpecimenReadout kind={s.readout} />
                <Photo src={SPECIMEN_PHOTO[s.id]} alt={s.name} onOpen={() => image(SPECIMEN_PHOTO[s.id], s.name)} />
              </article>
            </section>
            <section className={i % 2 ? "beat beat-right" : "beat"} data-pose={`${s.id}X`}>
              <article className="plate">
                <header className="plate-head"><span>{t(ui.anatomy)} 0{i + 1}</span><span>{s.name}</span></header>
                <p>{t(s.build)}</p>
                <ol className="parts">
                  {s.parts.map((p, k) => (
                    <li key={k}>
                      <b>0{k + 1}</b>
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

        <section className="beat beat-right" data-pose="system">
          <article className="plate plate-wide">
            <header className="plate-head"><span>Emotion reactor</span><span>{t(ui.live)}</span></header>
            <h2>{t(system.title)}</h2>
            <p>{t(system.body)}</p>
            <EmotionPool />
            <p className="small">{t(system.note)}</p>
          </article>
        </section>

        <section className="beat beat-low beat-right" data-pose="visitors">
          <article className="plate">
            <header className="plate-head"><span>YES!! Year End Showcase</span><span>2026</span></header>
            <h2>{t(visitors.title)}</h2>
            <p>{t(visitors.body)}</p>
            <button className="btn" onClick={film}>{t(ui.film)}</button>
          </article>
        </section>

        <section className="wall" data-cover aria-label={t(visitors.title)}>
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
        </section>

        <section className="story" data-pose="timeline" data-story>
          <div className="story-intro plate">
            <header className="plate-head"><span>README v1 → v3</span><span>2026</span></header>
            <h2>{t(timelineIntro.title)}</h2>
            <p>{t(timelineIntro.body)}</p>
          </div>
          <ol>
            {timeline.map((s) => (
              <li key={s.stage} data-stage={s.stage}>
                <article className="plate">
                  <header className="plate-head"><span>{String(s.stage + 1).padStart(2, "0")} / {String(timeline.length).padStart(2, "0")}</span><span>{t(s.when)}</span></header>
                  <h3>{t(s.title)}</h3>
                  <p>{t(s.text)}</p>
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
                  {s.image && <Photo src={s.image.src} alt={t(s.image.alt)} onOpen={() => image(s.image!.src, t(s.image!.alt))} />}
                  {s.links && (
                    <p className="links">
                      {s.links.map(([label, href]) => (
                        <a key={href} href={href}>{label}</a>
                      ))}
                    </p>
                  )}
                </article>
              </li>
            ))}
          </ol>
        </section>

        <section className="beat end" data-pose="end">
          <article className="plate">
            <header className="plate-head"><span>/console</span><span>OSC</span></header>
            <h2>{t(credits.consoleTitle)}</h2>
            <p>{t(credits.consoleBody)}</p>
            <Link className="btn" href="/console">{t(ui.console)}</Link>
          </article>
          <article className="plate">
            <header className="plate-head"><span>Credits</span><span>DATT 3700</span></header>
            <h2>{t(credits.title)}</h2>
            <p className="team">{credits.team}</p>
            <p>{t(credits.role)}</p>
            <p className="links">
              <a href={LINKS.repo}>{t(credits.repo)}</a>
              <a href={LINKS.eyeseed}>EyeSeed</a>
              <a href={LINKS.showcase}>{t(credits.showcase)}</a>
            </p>
            <p className="small">{t(credits.thanks)}</p>
          </article>
        </section>
      </main>

      <Dock hidden={covered || !!overlay || scene === "none"} />
      <MediaDialog item={overlay} onClose={() => setOverlay(null)} />
    </div>
  );
}
