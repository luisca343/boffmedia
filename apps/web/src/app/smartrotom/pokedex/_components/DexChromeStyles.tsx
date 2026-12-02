/**
 * Styles for the Pokédex chrome (HubSidebar + EntryHeader) that Tailwind classes
 * cannot express: registered `<color>` custom properties (so the type accent can
 * TRANSITION between entries), keyframes, `color-mix()` tints of the live accent,
 * the portrait's radar-ring echo, and the `data-compact` header states.
 *
 * Glow (coloured shadow) belongs to the home spotlight stage only; selected states
 * here are a flat accent fill, an underline or accent text.
 *
 * Rendered by both consumers; React 19 hoists a `<style href precedence>` into
 * <head> and dedupes it by `href`, so it lands once per document.
 *
 * Every accent read is `var(--pk-accent, #fb923c)`: pages without a Pokémon never
 * set it and get the Pokédex orange (`pk-primary-400`).
 */
const CSS = `
@property --pk-accent { syntax: "<color>"; inherits: true; initial-value: #fb923c; }
@property --pk-accent-2 { syntax: "<color>"; inherits: true; initial-value: #fb923c; }

.dex-scope {
  --dx-a: var(--pk-accent, #fb923c);
  --dx-b: var(--pk-accent-2, var(--pk-accent, #fb923c));
  --dx-on: var(--pk-on-accent, #0b111c);
  --dx-ink: color-mix(in oklab, var(--dx-a) 55%, #ffffff);
  --dx-soft: color-mix(in oklab, var(--dx-a) 15%, transparent);
  --dx-line: color-mix(in oklab, var(--dx-a) 40%, transparent);
  --dx-ease: cubic-bezier(.16, 1, .3, 1);
  --dx-spring: cubic-bezier(.34, 1.56, .64, 1);
}
.dex-accent-root { transition: --pk-accent .42s ease, --pk-accent-2 .42s ease; }

@keyframes dex-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
@keyframes dex-pop { 0% { transform: scale(1); } 35% { transform: scale(1.38) rotate(-8deg); } 100% { transform: scale(1); } }
@keyframes dex-toast { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }

.dex-focus:focus-visible { outline: 2px solid var(--dx-ink); outline-offset: 2px; }
.dex-bob { animation: dex-bob 3.4s ease-in-out infinite; }
.dex-pop { animation: dex-pop .45s var(--dx-spring); }

/* ── Sidebar ─────────────────────────────────────────────────────────── */
.dex-sidebar {
  position: relative; isolation: isolate; width: 16.25rem;
  background: linear-gradient(180deg, rgba(255,255,255,.028), rgba(255,255,255,.01));
  border-right: 1px solid rgba(255,255,255,.055);
  transition: width .3s var(--dx-ease);
}
.dex-sidebar[data-collapsed="true"] { width: 4.5rem; }
.dex-sidebar::before {
  content: ""; position: absolute; inset: 0 0 auto 0; height: 260px; z-index: -1; pointer-events: none;
  background: radial-gradient(260px 170px at 20% -12%, color-mix(in oklab, var(--dx-a) 24%, transparent), transparent 72%);
}
.dex-brand-tile {
  position: relative; display: grid; place-items: center; width: 36px; height: 36px; flex-shrink: 0;
  border-radius: 11px; color: var(--dx-on);
  background: radial-gradient(circle at 30% 22%, rgba(255,255,255,.4), transparent 46%),
    linear-gradient(140deg, var(--dx-a), color-mix(in oklab, var(--dx-b) 68%, #000));
  box-shadow: inset 0 1px 0 rgba(255,255,255,.35), inset 0 0 0 1px rgba(255,255,255,.12);
}
.dex-nav-link {
  position: relative; display: flex; align-items: center; gap: .625rem;
  padding: .3125rem .5rem .3125rem .3125rem; border-radius: 11px;
  color: #cdd7e3; font-size: .84375rem; font-weight: 400;
  transition: background .2s, color .2s;
}
.dex-nav-link:hover { background: rgba(255,255,255,.04); color: #f9fbfd; }
/* Bare glyph: the box only keeps the rail aligned, it draws nothing. */
.dex-nav-icon { display: grid; place-items: center; width: 30px; height: 30px; flex-shrink: 0; color: #97a6bb; transition: color .2s; }
.dex-nav-link:hover .dex-nav-icon { color: #e4eaf2; }
.dex-nav-link[aria-current="page"] { color: var(--dx-ink); }
.dex-nav-link[aria-current="page"]::before {
  content: ""; position: absolute; left: -.875rem; top: 9px; bottom: 9px; width: 3px; border-radius: 0 3px 3px 0;
  background: var(--dx-a);
}
.dex-nav-link[aria-current="page"] .dex-nav-icon { color: var(--dx-ink); }
.dex-count { margin-left: auto; font-size: .75rem; font-variant-numeric: tabular-nums; color: #97a6bb; transition: color .2s; }
.dex-nav-link[aria-current="page"] .dex-count { color: var(--dx-ink); }
.dex-sidebar[data-collapsed="true"] .dex-nav-link { justify-content: center; padding: .3125rem; }
.dex-sidebar[data-collapsed="true"] .dex-nav-link[aria-current="page"]::before { left: -.75rem; }
.dex-ring-track { stroke: rgba(255,255,255,.07); }
.dex-ring-seen { stroke: color-mix(in oklab, var(--dx-b) 45%, #cdd7e3); opacity: .45; transition: stroke-dasharray .6s var(--dx-ease); }
.dex-ring-caught { stroke: var(--dx-a); transition: stroke-dasharray .6s var(--dx-ease); }
.dex-recent-tile {
  position: relative; display: grid; place-items: center; aspect-ratio: 1; border-radius: 11px;
  background: rgba(255,255,255,.025); box-shadow: inset 0 0 0 1px rgba(255,255,255,.06);
  transition: background .2s, box-shadow .2s;
}
.dex-recent-tile:hover { background: var(--dx-soft); box-shadow: inset 0 0 0 1px var(--dx-line); }

/* ── Entry header ────────────────────────────────────────────────────── */
.dex-header {
  position: relative; isolation: isolate; overflow: hidden; flex-shrink: 0;
  background: linear-gradient(180deg, rgba(13,19,32,.97), rgba(8,12,22,.95));
  border-bottom: 1px solid rgba(255,255,255,.06);
}
.dex-header-fx {
  position: absolute; inset: 0; z-index: -1; pointer-events: none; transition: opacity .35s;
  background:
    radial-gradient(560px 250px at 6% -22%, color-mix(in oklab, var(--dx-a) 40%, transparent), transparent 70%),
    radial-gradient(480px 210px at 52% -46%, color-mix(in oklab, var(--dx-b) 26%, transparent), transparent 72%);
}
.dex-header-row {
  display: flex; flex-wrap: wrap; align-items: center; column-gap: 1.25rem; row-gap: .875rem;
  padding: 2.25rem 1.5rem 1.125rem; transition: padding .35s var(--dx-ease), column-gap .35s var(--dx-ease);
}
.dex-portrait { position: relative; flex-shrink: 0; width: 120px; height: 120px; transition: width .35s var(--dx-ease), height .35s var(--dx-ease); }
/* Echo of the home radar: static rings, no sweep, faded out toward the edge. */
.dex-portrait-rings {
  --ring: 22px;
  position: absolute; left: 50%; top: 50%; z-index: -1; width: 300px; aspect-ratio: 1; border-radius: 50%; pointer-events: none;
  transform: translate(-50%, -50%); opacity: .8; transition: opacity .3s;
  background: repeating-radial-gradient(circle, transparent 0 calc(var(--ring) - 1px), color-mix(in oklab, var(--dx-a) 30%, transparent) calc(var(--ring) - 1px) var(--ring));
  -webkit-mask-image: radial-gradient(circle, #000 30%, transparent 70%); mask-image: radial-gradient(circle, #000 30%, transparent 70%);
}
.dex-portrait-card {
  position: absolute; inset: 0; overflow: hidden; border-radius: 24px; transform: rotate(-4deg);
  background: radial-gradient(circle at 28% 18%, rgba(255,255,255,.38), transparent 44%),
    linear-gradient(150deg, var(--dx-a), color-mix(in oklab, var(--dx-b) 72%, #05080f));
  box-shadow: 0 14px 28px -16px rgba(0,0,0,.7), inset 0 1px 0 rgba(255,255,255,.3), inset 0 0 0 1px rgba(255,255,255,.14);
  transition: transform .35s var(--dx-ease), border-radius .35s var(--dx-ease), box-shadow .35s;
}
.dex-portrait-shadow {
  position: absolute; left: 50%; bottom: 20px; width: 72px; height: 10px; transform: translateX(-50%); border-radius: 50%;
  background: radial-gradient(closest-side, rgba(0,0,0,.45), transparent); transition: opacity .3s;
}
.dex-portrait-sprite {
  position: absolute; left: 50%; bottom: 24px; z-index: 1; width: 112px; height: 112px;
  transform: translateX(-50%); transform-origin: 50% 100%;
  transition: transform .35s var(--dx-ease), bottom .35s var(--dx-ease);
}
.dex-name { font-size: clamp(1.75rem, 1rem + 2.2vw, 2.5rem); line-height: 1.04; transition: font-size .35s var(--dx-ease); }
.dex-meta { font-size: .75rem; transition: font-size .35s var(--dx-ease); }
.dex-chips { max-height: 4.75rem; margin-top: .75rem; overflow: hidden; transition: max-height .3s var(--dx-ease), margin-top .3s var(--dx-ease), opacity .25s; }
.dex-compact-only { max-width: 0; opacity: 0; overflow: hidden; transition: max-width .3s var(--dx-ease), opacity .25s; }
.dex-icon-btn {
  position: relative; display: grid; place-items: center; width: 36px; height: 36px; border-radius: 10px;
  color: #cdd7e3; background: rgba(255,255,255,.04); box-shadow: inset 0 0 0 1px rgba(255,255,255,.08);
  transition: background .2s, color .2s, box-shadow .2s, transform .15s;
}
.dex-icon-btn:hover { color: #fff; background: color-mix(in oklab, var(--dx-a) 14%, rgba(255,255,255,.04)); box-shadow: inset 0 0 0 1px var(--dx-line); }
.dex-icon-btn:active { transform: scale(.93); }
.dex-icon-btn[aria-pressed="true"] { color: var(--dx-ink); background: color-mix(in oklab, var(--dx-a) 20%, transparent); box-shadow: inset 0 0 0 1px var(--dx-line); }
.dex-toast {
  position: absolute; top: calc(100% + 6px); right: 0; z-index: 30; white-space: nowrap; pointer-events: none;
  font-size: .75rem; padding: 4px 8px; border-radius: 8px; color: var(--dx-ink);
  background: #0c1321; box-shadow: inset 0 0 0 1px var(--dx-line), 0 8px 20px rgba(0,0,0,.4);
  animation: dex-toast .18s var(--dx-ease);
}
.dex-pager-card {
  display: flex; align-items: center; gap: .375rem; padding: .25rem .5rem .25rem .25rem; border-radius: 12px;
  color: #cdd7e3; background: rgba(255,255,255,.03); box-shadow: inset 0 0 0 1px rgba(255,255,255,.07);
  transition: background .2s, box-shadow .2s, padding .35s var(--dx-ease);
}
.dex-pager-card[data-dir="next"] { padding: .25rem .25rem .25rem .5rem; }
.dex-pager-card:hover { color: #fff; background: color-mix(in oklab, var(--dx-a) 12%, rgba(255,255,255,.03)); box-shadow: inset 0 0 0 1px var(--dx-line); }
.dex-pager-sprite { display: grid; place-items: center; width: 40px; height: 40px; flex-shrink: 0; transition: transform .28s var(--dx-spring); }
.dex-pager-card:hover .dex-pager-sprite, .dex-pager-card:focus-visible .dex-pager-sprite { transform: translateY(-5px) scale(1.1); }
.dex-pager-text { display: flex; flex-direction: column; max-width: 8.5rem; overflow: hidden; white-space: nowrap; line-height: 1.15; transition: max-width .3s var(--dx-ease), opacity .2s; }
.dex-tabs { position: relative; display: flex; gap: 2px; padding: 0 1.125rem; overflow-x: auto; scrollbar-width: none; }
.dex-tabs::-webkit-scrollbar { display: none; }
.dex-tab {
  position: relative; z-index: 1; display: inline-flex; align-items: center; gap: .4375rem; white-space: nowrap;
  padding: .75rem; font-size: .8125rem; font-weight: 400; color: #97a6bb; border-radius: 8px; transition: color .2s;
}
.dex-tab:hover { color: #f2f6fa; }
.dex-tab[aria-current] { color: var(--dx-ink); }
.dex-tab-indicator {
  position: absolute; left: 0; top: 0; bottom: 0; pointer-events: none; opacity: 0;
  transition: transform .38s var(--dx-ease), width .38s var(--dx-ease), opacity .2s;
}
.dex-tab-indicator[data-ready="true"] { opacity: 1; }
.dex-tab-indicator::before {
  content: ""; position: absolute; inset: 5px 0 7px; border-radius: 9px;
  background: color-mix(in oklab, var(--dx-a) 13%, transparent);
}
.dex-tab-indicator::after {
  content: ""; position: absolute; left: 16%; right: 16%; bottom: 0; height: 3px; border-radius: 3px 3px 0 0;
  background: var(--dx-a);
}

/* Compact (scrolled) header */
.dex-header[data-compact="true"] .dex-header-row { flex-wrap: nowrap; padding: .5rem 1.5rem; column-gap: .875rem; }
.dex-header[data-compact="true"] .dex-header-fx { opacity: .55; }
.dex-header[data-compact="true"] .dex-portrait-rings,
.dex-header[data-compact="true"] .dex-portrait-shadow { opacity: 0; }
.dex-header[data-compact="true"] .dex-portrait { width: 48px; height: 48px; }
.dex-header[data-compact="true"] .dex-portrait-card { transform: none; border-radius: 12px; box-shadow: inset 0 0 0 1px rgba(255,255,255,.14); }
.dex-header[data-compact="true"] .dex-portrait-sprite { bottom: 2px; transform: translateX(-50%) scale(.4); }
.dex-header[data-compact="true"] .dex-bob { animation: none; }
.dex-header[data-compact="true"] .dex-name { font-size: 1.25rem; }
.dex-header[data-compact="true"] .dex-meta { font-size: .75rem; }
.dex-header[data-compact="true"] .dex-chips { max-height: 0; margin-top: 0; opacity: 0; }
.dex-header[data-compact="true"] .dex-compact-only { max-width: 4rem; opacity: 1; }
.dex-header[data-compact="true"] .dex-pager-text { max-width: 0; opacity: 0; }
.dex-header[data-compact="true"] .dex-pager-card { padding: .125rem; }
.dex-header[data-compact="true"] .dex-tab { padding-top: .5rem; padding-bottom: .5rem; }

@media (max-width: 1279px) { .dex-pager-text { display: none; } }
@media (max-width: 639px) {
  .dex-header-row { padding: 1.75rem 1rem 1rem; }
  .dex-header[data-compact="true"] .dex-header-row { padding: .5rem 1rem; }
  .dex-portrait { width: 96px; height: 96px; }
  .dex-portrait-rings { width: 240px; }
  .dex-portrait-sprite { bottom: 18px; transform: translateX(-50%) scale(.86); }
  .dex-header[data-compact="true"] .dex-actions-secondary { display: none; }
  .dex-tabs { padding: 0 .5rem; }
}

@media (prefers-reduced-motion: reduce) {
  .dex-accent-root { transition: none; }
  .dex-bob, .dex-pop, .dex-toast { animation: none !important; }
  .dex-header, .dex-header *, .dex-header *::before, .dex-header *::after,
  .dex-sidebar, .dex-sidebar *, .dex-sidebar *::before { transition-duration: 1ms !important; }
  .dex-pager-card:hover .dex-pager-sprite, .dex-pager-card:focus-visible .dex-pager-sprite { transform: none; }
}
`

export function DexChromeStyles() {
  return (
    <style href="pk-dex-chrome" precedence="medium">
      {CSS}
    </style>
  )
}
