"use client";

import { useEffect, useState } from "react";

/** True when the reader asked for no motion. Server and first paint assume motion. */
function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  return reduced;
}

/**
 * The breaking-news rail. The track holds the items twice and slides exactly
 * -50%, so the second copy lands where the first began and the loop is seamless.
 *
 * With `pauseLabel` + `resumeLabel` a 44px button outside the track pauses it;
 * hover and focus-within pause it too. Under prefers-reduced-motion the row is
 * static and the duplicate copy is not rendered at all. Without those props it
 * renders as it always did (the showcase relies on that).
 */
export function Marquee({
  items,
  variant = "yellow",
  label,
  pauseLabel,
  resumeLabel,
  durationSeconds,
}: {
  items: string[];
  variant?: "yellow" | "pink";
  label: string;
  pauseLabel?: string;
  resumeLabel?: string;
  /** One full loop. Defaults to the stylesheet's own duration. */
  durationSeconds?: number;
}) {
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();

  if (items.length === 0) return null;

  const shell =
    variant === "pink"
      ? "bg-ft-pink text-ft-ink border-y-ft border-ft-ink"
      : "bg-ft-yellow text-ft-ink border-y-ft border-ft-ink";
  const sep = variant === "pink" ? "bg-ft-yellow" : "bg-ft-pink";
  const hasButton = Boolean(pauseLabel && resumeLabel);
  const rendered = reduced ? items : [...items, ...items];

  return (
    <div
      className={`group flex items-stretch ${shell}`}
      aria-label={label}
      role="region"
    >
      <div className="min-w-0 flex-1 overflow-hidden">
        <div
          data-paused={paused}
          style={durationSeconds ? { animationDuration: `${durationSeconds}s` } : undefined}
          className={[
            "inline-flex whitespace-nowrap",
            reduced ? "" : "animate-ft-marquee",
            "group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused]",
            "data-[paused=true]:[animation-play-state:paused] motion-reduce:animate-none",
          ].join(" ")}
        >
          {rendered.map((item, i) => (
            <span
              key={i}
              className="font-ft-display inline-flex items-center gap-3.5 px-5 py-2 text-lg tracking-[0.05em]"
              // The duplicate half is decoration; a screen reader should read the
              // headlines once, not twice.
              aria-hidden={i >= items.length}
            >
              <span
                className={`inline-block h-2 w-2 rotate-45 rounded-full border-2 border-ft-ink ${sep}`}
                aria-hidden="true"
              />
              {item}
            </span>
          ))}
        </div>
      </div>
      {hasButton && !reduced ? (
        <button
          type="button"
          aria-pressed={paused}
          aria-label={paused ? resumeLabel : pauseLabel}
          onClick={() => setPaused((p) => !p)}
          className="border-ft m-0.5 flex size-11 shrink-0 items-center justify-center self-center rounded-full border-ft-ink bg-white text-ft-ink"
        >
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
            {paused ? (
              <path d="M3 1.5 L10.5 6 L3 10.5 Z" fill="currentColor" />
            ) : (
              <>
                <rect x="2" y="1.5" width="2.6" height="9" fill="currentColor" />
                <rect x="7.4" y="1.5" width="2.6" height="9" fill="currentColor" />
              </>
            )}
          </svg>
        </button>
      ) : null}
    </div>
  );
}
