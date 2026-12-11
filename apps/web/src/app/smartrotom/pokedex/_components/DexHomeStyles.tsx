/**
 * Styles for the Pokédex screens that Tailwind classes cannot express: the index
 * (view tabs, readout screen, cell states), the journal and its calendar, the timeline, the goals
 * dialog backdrop, the registry's radar disc, `color-mix()` tints of the live accent and the
 * staggered entrances. Builds on the `.dex-scope` tokens from `DexChromeStyles`
 * (`--dx-a`, `--dx-b`, `--dx-on`, `--dx-ink`, `--dx-line`, easings).
 *
 * Same delivery as DexChromeStyles: React 19 hoists and dedupes `<style href>`.
 * Every animation stops under `prefers-reduced-motion`.
 *
 * Hover is a border or background change, never a lift; nothing loops unless it
 * shows live state (the registry's radar sweep, skeletons).
 */
const CSS = `
@keyframes dex-spin { to { transform: rotate(360deg); } }
@keyframes dex-rise { from { opacity: 0; transform: translateY(10px) scale(.97); } to { opacity: 1; transform: none; } }
@keyframes dex-shimmer { from { background-position: -160% 0; } to { background-position: 160% 0; } }
@keyframes dex-dialog-in { from { opacity: 0; transform: translateY(12px) scale(.98); } to { opacity: 1; transform: none; } }

.dex-panel {
  position: relative; isolation: isolate; border-radius: 18px;
  background: linear-gradient(180deg, rgba(255,255,255,.034), rgba(255,255,255,.012));
  box-shadow: inset 0 0 0 1px rgba(255,255,255,.065);
}
.dex-panel-head { display: flex; align-items: center; justify-content: space-between; gap: .75rem; flex-wrap: wrap; }
.dex-link { color: #97a6bb; transition: color .2s; }
.dex-link:hover { color: var(--dx-ink); }
.dex-skel {
  border-radius: 10px;
  background: linear-gradient(90deg, rgba(255,255,255,.035) 20%, rgba(255,255,255,.075) 50%, rgba(255,255,255,.035) 80%) 0 0 / 300% 100%;
  animation: dex-shimmer 1.6s ease-in-out infinite;
}

/* Figures in the body face: Orbitron draws 0 as a slashed box that reads as a "forbidden" sign. */
.dex-figure { font-family: inherit; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -.02em; }
/* Mono readouts in the lifted accent (the registry's screens). */
.dex-lcd { font-variant-numeric: tabular-nums; color: color-mix(in oklab, var(--dx-ink) 70%, #97a6bb); letter-spacing: .02em; }

.dex-disc {
  --ring: 26px;
  position: absolute; aspect-ratio: 1; border-radius: 50%; pointer-events: none;
  background:
    linear-gradient(90deg, transparent calc(50% - .5px), color-mix(in oklab, var(--dx-a) 22%, transparent) calc(50% - .5px) calc(50% + .5px), transparent calc(50% + .5px)),
    linear-gradient(0deg, transparent calc(50% - .5px), color-mix(in oklab, var(--dx-a) 22%, transparent) calc(50% - .5px) calc(50% + .5px), transparent calc(50% + .5px)),
    repeating-radial-gradient(circle, transparent 0 calc(var(--ring) - 1px), color-mix(in oklab, var(--dx-a) 28%, transparent) calc(var(--ring) - 1px) var(--ring));
  -webkit-mask-image: radial-gradient(circle, #000 35%, transparent 71%); mask-image: radial-gradient(circle, #000 35%, transparent 71%);
}
.dex-sweep {
  position: absolute; inset: 0; border-radius: 50%;
  background: conic-gradient(from 0deg, color-mix(in oklab, var(--dx-a) 50%, transparent), transparent 24%);
  animation: dex-spin 4.8s linear infinite;
}
.dex-disc[data-idle="true"] .dex-sweep { animation-duration: 9s; opacity: .45; }
/* Spawn tiles are Tailwind in SpawnTile.tsx (shared with biome pages, which do not load this sheet). */
.dex-rise { animation: dex-rise .5s var(--dx-ease) both; animation-delay: calc(var(--i, 0) * 34ms); }

/* ── Mi Pokédex (journal) ───────────────────────────────────────────── */
.dex-mine-figures { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; background: #2c2623; border-block: 1px solid #2c2623; } /* pk-ln-1 */
@media (min-width: 1024px) { .dex-mine-figures { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
.dex-mine-figures > li { background: #161312; } /* pk-gr-1, like every other panel */
.dex-mine-regions { display: grid; grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr)); gap: .5rem; }
.dex-mine-region { display: grid; grid-template-columns: minmax(0, 1fr); gap: .5rem; padding: .875rem 1rem; border-radius: 12px; background: rgba(255,255,255,.025); box-shadow: inset 0 0 0 1px rgba(255,255,255,.05); transition: background .2s, box-shadow .2s; }
.dex-mine-region:hover, .dex-mine-region:focus-visible { background: color-mix(in oklab, var(--dx-a) 10%, rgba(255,255,255,.02)); box-shadow: inset 0 0 0 1px var(--dx-line); }
.dex-mine-region .dex-meter { height: 4px; }
.dex-calendar { display: grid; grid-template-rows: repeat(7, 14px); grid-auto-flow: column; grid-template-columns: repeat(var(--weeks), 14px); gap: 3px; }
.dex-calendar-day { border-radius: 3px; background: color-mix(in oklab, var(--pk-accent-ui, #fb923c) calc(var(--v, 0) * 100%), rgba(255,255,255,.05)); }
.dex-calendar-day[data-future] { opacity: .3; }

/* ── Living dex ─────────────────────────────────────────────────────── */
/* View tabs: a region or a type, with a hairline progress meter under each. */
.dex-vtab {
  position: relative; display: flex; flex-direction: column; align-items: flex-start; gap: .125rem; flex-shrink: 0;
  min-width: 5.75rem; padding: .5rem .75rem .75rem; border-radius: 10px 10px 0 0; color: #97a6bb; text-align: left;
  transition: color .2s, background .2s;
}
.dex-vtab:hover { color: #f2f6fa; background: rgba(255,255,255,.03); }
.dex-vtab[aria-selected="true"] { color: #f9fbfd; background: rgba(255,255,255,.045); }
.dex-vtab[aria-selected="true"]::after {
  content: ""; position: absolute; left: .5rem; right: .5rem; bottom: -1px; height: 2px; border-radius: 2px;
  background: var(--pk-accent-ui, #fb923c);
}
.dex-vtab-meter { position: absolute; left: .75rem; right: .75rem; bottom: .375rem; height: 2px; border-radius: 2px; background: rgba(255,255,255,.07); overflow: hidden; }
.dex-vtab-meter > span { display: block; height: 100%; background: color-mix(in oklab, var(--t, var(--dx-a)) 80%, #fff); opacity: .75; transition: width .9s var(--dx-ease); }
.dex-vtab[data-done="true"] .dex-vtab-meter > span { background: #facc15; }

/* The device screen above the grid: fixed height so peeking at an entry never moves the grid. */
.dex-readout {
  position: relative; overflow: hidden; display: flex; align-items: center; gap: 1.25rem; height: 7.5rem; padding: 0 1.25rem;
  border-radius: 14px;
  background:
    repeating-linear-gradient(0deg, rgba(255,255,255,.018) 0 1px, transparent 1px 4px),
    radial-gradient(420px 160px at 12% 50%, color-mix(in oklab, var(--dx-a) 22%, transparent), transparent 72%),
    #070b13;
  box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--dx-a) 26%, rgba(255,255,255,.06)), inset 0 1px 18px rgba(0,0,0,.6);
}
.dex-readout-art { display: grid; place-items: center; min-width: 6rem; height: 100%; filter: drop-shadow(0 10px 12px rgba(0,0,0,.5)); }
/* The Pokémon index head: region tabs on a hairline, the progress screen under them. */
.dex-index-head { gap: .875rem; }
.dex-index-head [role="tablist"] { border-bottom: 1px solid rgba(255,255,255,.06); }
.dex-index-head .dex-readout { height: auto; min-height: 7.5rem; padding: 1rem 1.25rem; }
@media (max-width: 639.98px) { .dex-index-head .dex-readout-art { display: none; } }
/* Compact screens: the head must leave the first row of the list above the fold. */
@media (max-width: 1179.98px), (max-height: 560px) {
  .dex-index-head { gap: .5rem; }
  .dex-index-head .dex-vtab { padding-top: .375rem; padding-bottom: .625rem; }
  .dex-index-head .dex-readout { min-height: 0; padding: .5rem 1rem; }
  .dex-index-head .dex-readout-art { min-width: 4.5rem; transform: scale(.8); transform-origin: left center; }
}
@media (max-height: 560px) {
  .dex-index-head .dex-readout-art { display: none; }
}
@media (max-width: 1179.98px), (max-height: 560px) {
  .dex-index-head .dex-readout h2 { font-size: 1.375rem; }
}
.dex-readout[data-peek="true"] { animation: dex-peek .18s var(--dx-ease); }
@keyframes dex-peek { from { opacity: .4; } to { opacity: 1; } }

.dex-cell {
  position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .125rem;
  aspect-ratio: 1 / 1.08; padding: .25rem; border-radius: 12px;
  background: rgba(255,255,255,.028); box-shadow: inset 0 0 0 1px rgba(255,255,255,.04);
  transition: background .15s, box-shadow .15s;
}
.dex-cell:hover, .dex-cell:focus-visible { background: color-mix(in oklab, var(--dx-a) 14%, rgba(255,255,255,.03)); box-shadow: inset 0 0 0 1px var(--dx-line); }
.dex-cell-sprite { transition: transform .2s var(--dx-spring); }
.dex-cell:hover .dex-cell-sprite { transform: translateY(-2px) scale(1.08); }
/* Seen, not caught: the sprite is there but faded, so the caught ones read first. */
.dex-cell[data-status="seen"] .dex-cell-sprite { opacity: .42; }
.dex-cell[data-status="seen"]:hover .dex-cell-sprite, .dex-cell[data-status="seen"]:focus-visible .dex-cell-sprite { opacity: .85; }
.dex-cell[data-status="unseen"] { background: rgba(255,255,255,.012); }
.dex-cell[data-status="unseen"] .dex-cell-sprite { opacity: .55; }
/* Caught in the last 7 days. */
.dex-cell[data-recent] { background: color-mix(in oklab, var(--dx-a) 12%, rgba(255,255,255,.02)); box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--dx-a) 55%, transparent); }

.dex-meter { position: relative; height: 6px; border-radius: 999px; overflow: hidden; background: rgba(255,255,255,.06); }
.dex-meter-caught { position: absolute; inset: 0 auto 0 0; border-radius: inherit; transition: width .9s var(--dx-ease); }
.dex-meter-caught { background: var(--dx-a); }

/* ── Timeline ───────────────────────────────────────────────────────── */
.dex-tl-day { position: relative; padding-left: 1.125rem; }
.dex-tl-day::before {
  content: ""; position: absolute; left: 4px; top: 1.125rem; bottom: -.25rem; width: 1px;
  background: linear-gradient(180deg, var(--dx-line), transparent);
}
.dex-tl-dot {
  position: absolute; left: 0; top: .3125rem; width: 9px; height: 9px; border-radius: 50%;
  background: var(--dx-a); box-shadow: 0 0 0 3px color-mix(in oklab, var(--dx-a) 20%, transparent);
}
.dex-tl-row { display: flex; align-items: center; gap: .75rem; padding: .25rem; border-radius: 12px; transition: background .2s, box-shadow .2s; }
.dex-tl-row:hover { background: color-mix(in oklab, var(--dx-a) 8%, rgba(255,255,255,.02)); box-shadow: inset 0 0 0 1px var(--dx-line); }
.dex-tl-sprite { display: grid; place-items: center; width: 40px; height: 40px; flex-shrink: 0; border-radius: 10px; background: rgba(255,255,255,.03); box-shadow: inset 0 0 0 1px rgba(255,255,255,.05); }
.dex-tl-sprite[data-shiny="true"] { background: rgba(240,171,252,.12); box-shadow: inset 0 0 0 1px rgba(240,171,252,.35); }
.dex-form-chip { display: inline-flex; align-items: center; gap: 4px; padding: 0 .375rem; border-radius: 6px; font-size: .75rem; line-height: 1.25rem; height: 1.25rem; color: #cdd7e3; background: rgba(255,255,255,.05); box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); white-space: nowrap; }
.dex-form-chip[data-shiny="true"] { color: #f5d0fe; background: rgba(240,171,252,.12); box-shadow: inset 0 0 0 1px rgba(240,171,252,.3); }

/* ── Streak ─────────────────────────────────────────────────────────── */
.dex-flame { display: inline-grid; place-items: center; }
.dex-flame[data-cold="true"] { filter: grayscale(1); opacity: .5; }
.dex-bar-caught { background: var(--dx-a); transition: height .7s var(--dx-ease); }
.dex-bar-seen { background: repeating-linear-gradient(135deg, rgba(205,215,227,.4) 0 2px, rgba(205,215,227,.14) 2px 4px); transition: height .7s var(--dx-ease); }
.dex-day-today { color: var(--dx-ink); font-weight: 700; }

/* ── Goals + dialog ─────────────────────────────────────────────────── */
.dex-goal-bar { height: 5px; border-radius: 999px; overflow: hidden; background: rgba(255,255,255,.06); }
.dex-goal-bar > span { display: block; height: 100%; border-radius: inherit; background: var(--g); transition: width .8s var(--dx-ease); }
.dex-dialog {
  margin: auto; padding: 0; border: 0; color: inherit; background: transparent; overflow: visible;
  width: min(40rem, calc(100vw - 2rem)); max-width: none; max-height: min(44rem, calc(100dvh - 2rem));
}
.dex-dialog::backdrop { background: rgba(3,6,9,.72); -webkit-backdrop-filter: blur(5px); backdrop-filter: blur(5px); }
.dex-dialog[open] { animation: dex-dialog-in .3s var(--dx-ease); }
.dex-dialog-card {
  display: flex; flex-direction: column; max-height: min(44rem, calc(100dvh - 2rem)); border-radius: 20px; overflow: hidden;
  background: radial-gradient(520px 200px at 0% -20%, color-mix(in oklab, var(--dx-a) 22%, transparent), transparent 70%), #0b1120;
  box-shadow: inset 0 0 0 1px rgba(255,255,255,.08), 0 30px 80px -20px rgba(0,0,0,.8);
}
.dex-goal-option {
  position: relative; display: flex; align-items: center; gap: .75rem; width: 100%; padding: .5rem .75rem; border-radius: 12px; text-align: left;
  background: rgba(255,255,255,.025); box-shadow: inset 0 0 0 1px rgba(255,255,255,.06); transition: background .2s, box-shadow .2s, opacity .2s;
}
.dex-goal-option:hover:not([aria-disabled="true"]) { background: rgba(255,255,255,.045); }
.dex-goal-option[aria-checked="true"] { background: color-mix(in oklab, var(--g) 12%, rgba(255,255,255,.02)); box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--g) 55%, transparent); }
.dex-goal-option[aria-disabled="true"] { opacity: .45; cursor: not-allowed; }
.dex-goal-check { display: grid; place-items: center; width: 20px; height: 20px; flex-shrink: 0; border-radius: 6px; box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.2); color: transparent; transition: background .2s, box-shadow .2s, color .2s; }
.dex-goal-option[aria-checked="true"] .dex-goal-check { background: var(--g); box-shadow: none; color: #0b111c; }
@media (prefers-reduced-motion: reduce) {
  .dex-sweep, .dex-rise, .dex-skel, .dex-dialog[open], .dex-readout, .dex-bob { animation: none !important; }
  .dex-panel *, .dex-dialog * { transition-duration: 1ms !important; }
}
`

export function DexHomeStyles() {
  return (
    <style href="pk-dex-home" precedence="medium">
      {CSS}
    </style>
  )
}
