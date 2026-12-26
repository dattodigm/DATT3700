"use client";

import { chapters, ui } from "@/lib/content/home";
import { useLang } from "@/components/lang";

const PETALS = [0, 60, 120, 180, 240, 300];

/**
 * The table of contents as a flower stem down the right edge: one bud per chapter,
 * the stem fills as the page is read, and the chapter being read is in bloom.
 * How full the stem is comes from --rail, written by the scroll driver. The smaller
 * buds are the stops inside the timeline; `reach` is the last stop that has been passed.
 */
export function Rail({ current, reach, hint, onGo }: { current: number; reach: number; hint: boolean; onGo: (id: string) => void }) {
  const { t } = useLang();
  return (
    <nav className="rail" aria-label={t(ui.chapters)} data-hint={hint || undefined}>
      <ol>
        {chapters.map((c, i) => (
          <li key={c.id} data-sub={c.sub || undefined} data-past={(i <= reach && i !== current) || undefined} data-now={i === current || undefined}>
            <a
              href={`#${c.id}`}
              aria-current={i === current ? "step" : undefined}
              onClick={(e) => {
                e.preventDefault();
                onGo(c.id);
              }}
            >
              <span>{t(c.label)}</span>
              <svg viewBox="-10 -10 20 20" aria-hidden>
                <g className="rail-flower">
                  {PETALS.map((a) => (
                    <ellipse key={a} rx="2.7" ry="4.3" cy="-4.9" transform={`rotate(${a})`} />
                  ))}
                </g>
                <circle className="rail-bud" r="3" />
              </svg>
            </a>
          </li>
        ))}
      </ol>
      <svg className="rail-tip" viewBox="0 0 12 18" aria-hidden>
        <path d="M6 0v15M1.5 10.5 6 15l4.5-4.5" />
      </svg>
    </nav>
  );
}

/** Under the hero text: says the page continues, and takes the reader to the next chapter. */
export function ScrollCue({ onGo }: { onGo: () => void }) {
  const { t } = useLang();
  return (
    <button className="cue" onClick={onGo}>
      <svg viewBox="0 0 28 28" aria-hidden>
        <circle cx="14" cy="14" r="13" />
        <path d="M14 8v11M9.5 14.5 14 19l4.5-4.5" />
      </svg>
      <span>
        <b>{t(ui.cue)}</b>
        {t(ui.cueNote)}
      </span>
    </button>
  );
}
