"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Component, useCallback, useEffect, useState, type ReactNode } from "react";
import { view } from "@/components/twin/view";
import { clips, credits, LINKS, specimens, system, timeline, timelineIntro, ui, visitors } from "@/lib/content/home";
import { getSim } from "@/lib/garden/sim";
import { Dock } from "./dock";
import { LangProvider, useLang } from "./lang";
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
  { id: "sentivora", at: [0.4, 4.35, 0] },
  { id: "luminroot", at: [-1.35, 2.95, 0.5] },
  { id: "velcryn", at: [1.8, 1.75, 0.6] },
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

function Story() {
  const { t, lang, setLang } = useLang();
  const { active, covered } = useStoryScroll();
  const [scene, setScene] = useState<"wait" | "loading" | "ready" | "none">("wait");
  const [explore, setExplore] = useState(false);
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
  const film = () => setOverlay({ kind: "video", src: "/media/film.mp4", poster: "/media/film.jpg", label: "The Garden's Response, YES!! Year End Showcase 2026" });

  return (
    <div className="home" data-explore={explore || undefined}>
      <div className="stage" aria-hidden={!explore}>
        {scene !== "none" && scene !== "wait" && (
          <SceneBoundary onError={() => setScene("none")}>
            <TwinScene
              explore={explore}
              filmPlaying={active === "visitors" && !overlay && !covered}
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

      <header className="top">
        <a href="#top" className="top-name">The Garden&rsquo;s Response</a>
        <nav>
          <Link href="/console">{t({ zh: "控制台", en: "Console" })}</Link>
          <a href={LINKS.repo}>GitHub</a>
          <button onClick={() => setLang(lang === "zh" ? "en" : "zh")} lang={lang === "zh" ? "en" : "zh-CN"}>
            {lang === "zh" ? "English" : "中文"}
          </button>
        </nav>
      </header>

      {explore && (
        <button className="btn explore-exit" onClick={() => setExplore(false)}>{t(ui.exitExplore)}</button>
      )}

      <main id="top" inert={explore}>
        <section className="hero" data-pose="hero">
          <div className="hero-text">
            <h1>The Garden&rsquo;s Response</h1>
            <p className="hero-lead">{t(ui.lead)}</p>
            <p>{t(scene === "none" ? ui.noWebgl : ui.intro)}</p>
            <div className="actions">
              <button className="btn btn-solid" onClick={film}>{t(ui.film)}</button>
              {scene !== "none" && <button className="btn" onClick={() => setExplore(true)}>{t(ui.explore)}</button>}
            </div>
            <p className="hero-meta">{t(ui.meta)}</p>
          </div>
        </section>

        {specimens.map((s, i) => (
          <section key={s.id} className={i % 2 ? "beat" : "beat beat-right"} data-pose={s.id}>
            <article className="placard" id={s.id}>
              <h2>{s.name}</h2>
              <p className="placard-label">{t(s.label)}</p>
              <p>{t(s.build)}</p>
              <SpecimenReadout kind={s.readout} />
              <Photo src={SPECIMEN_PHOTO[s.id]} alt={s.name} onOpen={() => image(SPECIMEN_PHOTO[s.id], s.name)} />
            </article>
          </section>
        ))}

        <section className="beat" data-pose="system">
          <article className="placard placard-wide">
            <h2>{t(system.title)}</h2>
            <p>{t(system.body)}</p>
            <EmotionPool />
            <p className="small">{t(system.note)}</p>
          </article>
        </section>

        <section className="beat beat-low" data-pose="visitors">
          <article className="placard">
            <h2>{t(visitors.title)}</h2>
            <p>{t(visitors.body)}</p>
            <button className="btn btn-ink" onClick={film}>{t(ui.film)}</button>
          </article>
        </section>

        <section className="wall" data-cover aria-label={t(visitors.title)}>
          <div className="clips">
            {clips.map((c) => (
              <Clip
                key={c.id}
                id={c.id}
                label={t(c.label)}
                wide={c.wide}
                onOpen={() => setOverlay({ kind: "video", src: `/media/clip_${c.id}.mp4`, poster: `/media/clip_${c.id}.jpg`, label: t(c.label), loop: true })}
              />
            ))}
          </div>
        </section>

        <section className="story" data-pose="timeline" data-story>
          <div className="story-intro">
            <h2>{t(timelineIntro.title)}</h2>
            <p>{t(timelineIntro.body)}</p>
          </div>
          <ol>
            {timeline.map((s) => (
              <li key={s.stage} data-stage={s.stage}>
                <article className="placard">
                  <p className="when">{t(s.when)}</p>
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
          <article className="placard">
            <h2>{t(credits.consoleTitle)}</h2>
            <p>{t(credits.consoleBody)}</p>
            <Link className="btn btn-ink" href="/console">{t(ui.console)}</Link>
          </article>
          <article className="placard">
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

export function Home() {
  return (
    <LangProvider>
      <Story />
    </LangProvider>
  );
}
