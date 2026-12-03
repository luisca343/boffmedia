/**
 * Styles for the Pokédex home that Tailwind classes cannot express: the living dex
 * (view tabs, readout screen, sprite grid by status), the rail layout by grid areas, the
 * compact radar stage (repeating rings + conic sweep), rarity-tier tints via `--tier`, `color-mix()` tints of the live accent, the goal dialog backdrop, and the
 * staggered entrances. Builds on the `.dex-scope` tokens from `DexChromeStyles`
 * (`--dx-a`, `--dx-b`, `--dx-on`, `--dx-ink`, `--dx-line`, easings).
 *
 * Same delivery as DexChromeStyles: React 19 hoists and dedupes `<style href>`.
 * Every animation stops under `prefers-reduced-motion`.
 *
 * Glow (coloured shadow) lives on the spotlight stage only. Hover is a border or
 * background change, never a lift; nothing loops unless it shows live state
 * (radar sweep, blips, skeletons).
 */
const CSS = `
@keyframes dex-spin { to { transform: rotate(360deg); } }
@keyframes dex-ping { 0% { box-shadow: 0 0 0 0 color-mix(in oklab, var(--dx-a) 70%, transparent); } 100% { box-shadow: 0 0 0 12px transparent; } }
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

/* ── Masthead + layout ─────────────────────────────────────────────── */
/* ── Landing (full bleed, no sidebar) ───────────────────────────────── */
@keyframes dex-show-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
.dex-landing { background: #04070c; }
.dex-hero-wrap {
  position: relative; isolation: isolate; overflow: hidden; min-height: min(56rem, 88vh); display: flex; flex-direction: column;
  background:
    radial-gradient(900px 620px at 72% 52%, color-mix(in oklab, var(--dx-a) 30%, transparent), transparent 70%),
    radial-gradient(700px 500px at 0% 0%, color-mix(in oklab, var(--dx-b) 16%, transparent), transparent 70%),
    linear-gradient(180deg, #070b13 0%, #04070c 100%);
  transition: background .42s ease;
}
.dex-hero-wrap::after {
  content: ""; position: absolute; inset: auto 0 0 0; height: 30%; z-index: -1; pointer-events: none;
  background: linear-gradient(180deg, transparent, #04070c);
}
.dex-hero { position: relative; flex: 1; display: flex; align-items: center; }
.dex-hero > .relative { flex: 1; }
/* The giant radar behind the stage, centred on the right column. */
.dex-hero-rings {
  --ring: 64px;
  position: absolute; z-index: -1; left: 74%; top: 42%; width: min(70rem, 140vw); aspect-ratio: 1; transform: translate(-50%, -50%); border-radius: 50%; pointer-events: none;
  background:
    repeating-radial-gradient(circle, transparent 0 calc(var(--ring) - 1px), color-mix(in oklab, var(--dx-a) 18%, transparent) calc(var(--ring) - 1px) var(--ring));
  -webkit-mask-image: radial-gradient(circle, #000 20%, transparent 64%); mask-image: radial-gradient(circle, #000 20%, transparent 64%);
}
@media (max-width: 1023.98px) { .dex-hero-rings { left: 50%; top: 22%; } }
/* The hero: headline Pokémon on the left (name, meta, actions, search), its stage on the right. */
.dex-hero-grid { display: grid; align-items: center; gap: 1.5rem; min-height: min(36rem, 62vh); }
@media (min-width: 1024px) { .dex-hero-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 3rem; } }
.dex-hero-name {
  display: block; max-width: 100%; overflow-wrap: anywhere; color: #f9fbfd;
  font-family: Orbitron, ui-sans-serif, system-ui, sans-serif; font-weight: 700; letter-spacing: -.02em; line-height: .95;
  font-size: clamp(2.75rem, 6.2vw, 6.25rem);
  text-shadow: 0 10px 60px color-mix(in oklab, var(--dx-a) 40%, transparent);
  transition: color .2s;
}
.dex-hero-name:hover { color: var(--dx-ink); }
.dex-hero-stage { position: relative; width: 100%; max-width: 40rem; margin-inline: auto; aspect-ratio: 1 / .86; }
@media (max-width: 1023.98px) { .dex-hero-stage { max-width: 26rem; order: -1; } }
.dex-hero-stage .dex-disc { --ring: 52px; }
.dex-hero-stage .dex-sweep { opacity: .45; }
.dex-hero-stage .dex-stage-floor { bottom: 12%; width: 58%; height: 12%; }
/* The model box runs to the stage's bottom edge so a deep model can overhang the floor's front
   rim; HeroModel's FLOOR_Y puts the feet on the floor's centre (82% down = 12% bottom + 6%). */
.dex-hero-stage-model { position: absolute; inset: 4% 8% 0 8%; }
.dex-hero-model { position: absolute; inset: 0; }
.dex-hero-sprite { position: absolute; inset: 0; display: grid; place-items: end center; padding-bottom: 14%; filter: drop-shadow(0 24px 22px rgba(0,0,0,.55)); }
/* Size the sprite's wrapper, not the img: PokemonSprite's wrapper has an inline width, so a
   shrunk img sat at its left edge, off the floor's centre. */
.dex-hero-sprite > div { width: min(22rem, 72%) !important; max-height: none !important; }
.dex-hero-sprite img { width: 100% !important; height: auto; image-rendering: pixelated; }
.dex-hero-sprite[data-unseen="true"] img { filter: brightness(0) drop-shadow(0 0 1px color-mix(in oklab, var(--dx-a) 90%, #fff)) drop-shadow(0 0 18px color-mix(in oklab, var(--dx-a) 45%, transparent)); }
/* Figures in the body face: Orbitron draws 0 as a slashed box that reads as a "forbidden" sign. */
.dex-figure { font-family: inherit; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -.02em; }
/* Regions: one ruled row of doorways, each with its share caught. */
.dex-regions { display: grid; grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr)); gap: 1px; background: rgba(255,255,255,.07); border-block: 1px solid rgba(255,255,255,.07); }
.dex-regions > li { background: color-mix(in oklab, #04070c 82%, transparent); }
.dex-region { display: flex; flex-direction: column; gap: .375rem; height: 100%; padding: .875rem 1rem; transition: background .2s; }
.dex-region:hover, .dex-region:focus-visible { background: color-mix(in oklab, var(--dx-a) 10%, rgba(255,255,255,.02)); }
.dex-region .dex-meter { height: 4px; }
.dex-region[data-done="true"] .dex-meter-caught { background: #facc15; }
.dex-show-in { animation: dex-show-in .5s var(--dx-ease) both; }
.dex-show-dot { width: 8px; height: 8px; margin: 0 2px; border-radius: 999px; background: rgba(255,255,255,.22); transition: width .3s var(--dx-ease), background .3s; }
.dex-show-dot:hover { background: rgba(255,255,255,.45); }
.dex-show-dot[aria-current="true"] { width: 22px; background: var(--pk-accent-ui, #fb923c); }

.dex-band { position: relative; border-top: 1px solid rgba(255,255,255,.06); background: #04070c; }
/* Flat on purpose: a corner glow here read as a smudge behind live data. */
.dex-band-live { background: #05080e; }
/* Doorways: one grid ruled by hairlines (1px gaps over a line-coloured background), no cards. */
.dex-doors { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; background: rgba(255,255,255,.07); border-block: 1px solid rgba(255,255,255,.07); }
@media (max-width: 639.98px) { .dex-door { min-height: 0; padding: 1.25rem 1rem; } }
@media (min-width: 1024px) { .dex-doors { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 639.98px) { .dex-doors { grid-template-columns: minmax(0, 1fr); } }
.dex-doors > li { background: #04070c; }
.dex-door {
  position: relative; display: flex; flex-direction: column; gap: .625rem; height: 100%; min-height: 13.5rem; padding: 1.5rem;
  transition: background .25s;
}
.dex-door:hover, .dex-door:focus-visible { background: rgba(255,255,255,.015); }
/* Device vocabulary, shared with the readout screen: mono readouts in the lifted accent, and a
   scanlined screen inset with a status LED. No glow behind the panels. */
.dex-lcd { font-variant-numeric: tabular-nums; color: color-mix(in oklab, var(--dx-ink) 70%, #97a6bb); letter-spacing: .02em; }
.dex-door-screen {
  position: relative; overflow: hidden; display: flex; align-items: stretch; margin-top: auto; min-height: 8rem; padding: .75rem 1rem;
  border-radius: 12px;
  background: repeating-linear-gradient(0deg, rgba(255,255,255,.02) 0 1px, transparent 1px 4px), #070b13;
  box-shadow: inset 0 0 0 1px rgba(255,255,255,.07), inset 0 1px 16px rgba(0,0,0,.6);
  transition: box-shadow .25s;
}
.dex-door-screen::after {
  content: ""; position: absolute; top: .625rem; right: .625rem; width: 5px; height: 5px; border-radius: 50%;
  background: color-mix(in oklab, var(--dx-ink) 60%, #34d399);
}
.dex-door:hover .dex-door-screen, .dex-door:focus-visible .dex-door-screen { box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--dx-a) 55%, transparent), inset 0 1px 16px rgba(0,0,0,.6); }
/* Side by side, never overlapped: overlapping silhouettes merge into one shapeless blob. */
.dex-door-sprites { display: flex; align-items: flex-end; gap: .25rem; margin-left: -.375rem; transition: transform .35s var(--dx-spring); }
.dex-door:hover .dex-door-sprites { transform: translateY(-2px); }
.dex-segments { display: flex; flex: 1; gap: 2px; height: 8px; }
.dex-segments > span { flex: 1; border-radius: 1px; background: rgba(255,255,255,.06); }
.dex-segments > span[data-on="true"] { background: var(--dx-ink); }
.dex-door-radar { position: absolute; inset: 0; }
.dex-door-radar .dex-disc { --ring: 18px; }
/* Quiet sweep: the full-strength wedge read as a glare across the panel. */
.dex-door-radar .dex-sweep { opacity: .3; }
.dex-door-blip { position: absolute; transform: translate(-50%, -50%); }
.dex-week { display: flex; gap: 3px; }
.dex-week-day {
  display: grid; place-items: center; width: 1.375rem; height: 1.375rem; border-radius: 4px;
  font-size: .625rem; font-weight: 600; color: #677790; background: rgba(255,255,255,.05);
}
.dex-week-day[data-on="true"] { color: #04070c; background: var(--dx-ink); }
.dex-week-day[data-today="true"] { box-shadow: inset 0 0 0 1px rgba(255,255,255,.5); }
.dex-door-arrow { color: var(--dx-ink); opacity: 0; transform: translateX(-6px); transition: opacity .25s, transform .25s var(--dx-ease); }
.dex-door:hover .dex-door-arrow, .dex-door:focus-visible .dex-door-arrow { opacity: 1; transform: none; }
/* Reference sections: compact, four across, ruled like the doorways. */
.dex-refs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; background: rgba(255,255,255,.07); border-block: 1px solid rgba(255,255,255,.07); }
@media (min-width: 1024px) { .dex-refs { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
@media (max-width: 479.98px) { .dex-refs { grid-template-columns: minmax(0, 1fr); } }
.dex-refs > li { background: #04070c; }
.dex-ref { display: flex; flex-direction: column; gap: .25rem; height: 100%; padding: 1rem 1.25rem; transition: background .2s; }
.dex-ref:hover, .dex-ref:focus-visible { background: rgba(255,255,255,.025); }
/* Live grid: twelve small screens, the two rarest 2×2 on wide screens (2×4 + 10 = 18 = 3 rows of 6). */
.dex-live-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); grid-auto-flow: dense; gap: .375rem; }
@media (min-width: 640px) { .dex-live-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .5rem; } }
@media (min-width: 1024px) {
  .dex-live-grid { grid-template-columns: repeat(6, minmax(0, 1fr)); }
  .dex-live-grid > li[data-large="true"] { grid-column: span 2; grid-row: span 2; }
}
.dex-live-cell {
  display: flex; flex-direction: column; align-items: center; gap: .25rem; height: 100%; padding: .5rem .5rem .625rem; border-radius: 10px;
  background: repeating-linear-gradient(0deg, rgba(255,255,255,.018) 0 1px, transparent 1px 4px), #070b13;
  box-shadow: inset 0 0 0 1px rgba(255,255,255,.06);
  transition: box-shadow .2s, background-color .2s;
}
.dex-live-cell:hover, .dex-live-cell:focus-visible { box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--dx-a) 55%, transparent); }
.dex-live-cell[data-unseen="true"] { background-color: #05080e; }
.dex-live-cell-art { display: grid; flex: 1; place-items: center; transition: transform .2s var(--dx-spring); }
.dex-live-cell:hover .dex-live-cell-art { transform: translateY(-2px); }
.dex-live-cell[data-large="true"] { padding: .75rem .75rem 1rem; }
.dex-live-new { border-radius: 3px; padding: 0 .25rem; font-size: .5625rem; font-weight: 600; color: var(--dx-ink); box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--dx-ink) 45%, transparent); }
@media (min-width: 1280px) { .dex-live-log { border-left: 1px solid rgba(255,255,255,.07); padding-left: 2rem; } }
.dex-strip { display: flex; gap: .5rem; overflow-x: auto; padding-bottom: .5rem; scroll-snap-type: x proximity; scrollbar-width: thin; }
.dex-strip > * { scroll-snap-align: start; }
.dex-recent { display: grid; place-items: center; width: 4.5rem; height: 4.5rem; border-radius: 14px; background: rgba(255,255,255,.03); box-shadow: inset 0 0 0 1px rgba(255,255,255,.05); transition: background .2s, box-shadow .2s; }
.dex-recent:hover { background: color-mix(in oklab, var(--dx-a) 12%, rgba(255,255,255,.03)); box-shadow: inset 0 0 0 1px var(--dx-line); }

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
.dex-blip {
  position: absolute; width: 6px; height: 6px; border-radius: 50%; background: var(--dx-a);
  animation: dex-ping 2.4s ease-out infinite;
}
/* Static status dot: it carries live/scanning state, and the text beside it says which. */
.dex-live-led { display: inline-block; flex-shrink: 0; width: 7px; height: 7px; border-radius: 50%; background: #34d399; }
.dex-live-led[data-tone="off"] { background: #677790; }
.dex-live-led[data-tone="warn"] { background: #fbbf24; }
.dex-chip {
  display: inline-flex; align-items: center; gap: .5rem; padding: .25rem .5rem; border-radius: 8px;
  font-size: .75rem; color: #cdd7e3; background: rgba(255,255,255,.04); box-shadow: inset 0 0 0 1px rgba(255,255,255,.07);
}

/* Countdown ring */

/* Segmented rarity filter */
.dex-seg { display: inline-flex; gap: 2px; padding: 3px; border-radius: 11px; background: rgba(255,255,255,.035); box-shadow: inset 0 0 0 1px rgba(255,255,255,.06); }
.dex-seg > button {
  display: inline-flex; align-items: center; gap: .5rem; padding: .25rem .75rem; border-radius: 8px;
  font-size: .75rem; font-weight: 400; color: #97a6bb; white-space: nowrap; transition: color .2s, background .2s;
}
.dex-seg > button:hover { color: #f2f6fa; background: rgba(255,255,255,.04); }
/* Pressed = tinted fill + outline in the LIFTED accent (≥3:1 on the panel) + light text, so a
   dark spotlight type (Dark, Ghost) still reads as selected. */
.dex-seg > button[aria-pressed="true"] { color: #f2f6fa; background: color-mix(in oklab, var(--pk-accent-ui, #fb923c) 24%, transparent); box-shadow: inset 0 0 0 1px var(--pk-accent-ui, #fb923c); }
.dex-seg-n { font-size: .75rem; font-variant-numeric: tabular-nums; opacity: .75; }
/* "Favourites only": a standalone toggle with the segment's vocabulary (same height, same
   pressed fill), so it reads as one more filter beside the rarity segment. */

/* Spotlight stage */
.dex-stage {
  position: relative; isolation: isolate; overflow: hidden; border-radius: 18px; min-height: 17rem;
  background:
    radial-gradient(circle at 50% 60%, color-mix(in oklab, var(--dx-a) 52%, transparent), transparent 60%),
    linear-gradient(160deg, color-mix(in oklab, var(--dx-a) 28%, #0b1120), color-mix(in oklab, var(--dx-b) 16%, #060a12));
  box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--dx-a) 36%, transparent), inset 0 -60px 80px -50px rgba(0,0,0,.75);
}
.dex-stage-floor {
  position: absolute; left: 50%; bottom: 17%; width: 58%; height: 15%; transform: translateX(-50%); border-radius: 50%;
  background: radial-gradient(closest-side, rgba(0,0,0,.5), color-mix(in oklab, var(--dx-a) 30%, transparent) 70%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--dx-a) 45%, transparent), 0 0 30px -6px var(--dx-a);
}

/* Rarity tiers: --tier is set inline from RARITY_META */

/* Spawn tiles are Tailwind in SpawnTile.tsx (shared with biome pages, which do not load this sheet). */
.dex-rise { animation: dex-rise .5s var(--dx-ease) both; animation-delay: calc(var(--i, 0) * 34ms); }

/* ── Mi Pokédex (journal) ───────────────────────────────────────────── */
.dex-mine-figures { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; background: rgba(255,255,255,.07); border-block: 1px solid rgba(255,255,255,.07); }
@media (min-width: 1024px) { .dex-mine-figures { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
.dex-mine-figures > li { background: #070b13; }
.dex-mine-regions { display: grid; grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr)); gap: .5rem; }
.dex-mine-region { display: grid; grid-template-columns: minmax(0, 1fr); gap: .5rem; padding: .875rem 1rem; border-radius: 12px; background: rgba(255,255,255,.025); box-shadow: inset 0 0 0 1px rgba(255,255,255,.05); transition: background .2s, box-shadow .2s; }
.dex-mine-region:hover, .dex-mine-region:focus-visible { background: color-mix(in oklab, var(--dx-a) 10%, rgba(255,255,255,.02)); box-shadow: inset 0 0 0 1px var(--dx-line); }
.dex-mine-region .dex-meter { height: 4px; }
.dex-calendar { display: grid; grid-template-rows: repeat(7, 14px); grid-auto-flow: column; grid-template-columns: repeat(var(--weeks), 14px); gap: 3px; }
.dex-calendar-day { border-radius: 3px; background: color-mix(in oklab, var(--pk-accent-ui, #fb923c) calc(var(--v, 0) * 100%), rgba(255,255,255,.05)); }
.dex-calendar-day[data-future] { opacity: .3; }

/* ── Living dex ─────────────────────────────────────────────────────── */
.dex-living {
  position: relative; isolation: isolate; overflow: hidden; border-radius: 20px;
  background:
    radial-gradient(640px 260px at 0% -10%, color-mix(in oklab, var(--dx-a) 16%, transparent), transparent 70%),
    linear-gradient(180deg, rgba(255,255,255,.034), rgba(255,255,255,.012));
  box-shadow: inset 0 0 0 1px rgba(255,255,255,.065);
}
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
.dex-readout[data-peek="true"] { animation: dex-peek .18s var(--dx-ease); }
@keyframes dex-peek { from { opacity: .4; } to { opacity: 1; } }

.dex-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(3.875rem, 1fr)); gap: .3125rem; }
@media (max-width: 639.98px) { .dex-grid { grid-template-columns: repeat(auto-fill, minmax(3.75rem, 1fr)); gap: .25rem; } }
.dex-cell {
  position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .125rem;
  aspect-ratio: 1 / 1.08; padding: .25rem; border-radius: 12px;
  background: rgba(255,255,255,.028); box-shadow: inset 0 0 0 1px rgba(255,255,255,.04);
  transition: background .15s, box-shadow .15s;
}
.dex-cell:hover, .dex-cell:focus-visible { background: color-mix(in oklab, var(--dx-a) 14%, rgba(255,255,255,.03)); box-shadow: inset 0 0 0 1px var(--dx-line); }
.dex-cell-sprite { transition: transform .2s var(--dx-spring); }
.dex-cell:hover .dex-cell-sprite { transform: translateY(-2px) scale(1.08); }
.dex-cell-n { font-size: .625rem; line-height: 1; font-variant-numeric: tabular-nums; color: #75859d; }
.dex-cell[data-status="caught"] .dex-cell-n { color: #cdd7e3; }
/* Seen, not caught: the sprite is there but faded, so the caught ones read first. */
.dex-cell[data-status="seen"] .dex-cell-sprite { opacity: .42; }
.dex-cell[data-status="seen"]:hover .dex-cell-sprite, .dex-cell[data-status="seen"]:focus-visible .dex-cell-sprite { opacity: .85; }
.dex-cell[data-status="unseen"] { background: rgba(255,255,255,.012); }
.dex-cell[data-status="unseen"] .dex-cell-sprite { opacity: .55; }
/* Caught in the last 7 days. */
.dex-cell[data-recent] { background: color-mix(in oklab, var(--dx-a) 12%, rgba(255,255,255,.02)); box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--dx-a) 55%, transparent); }
.dex-cell-shiny { position: absolute; top: 5px; right: 5px; width: 10px; height: 10px; color: #f0abfc; }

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
.dex-btn-primary {
  display: inline-flex; align-items: center; justify-content: center; gap: .5rem; padding: .5rem 1rem; border-radius: 10px;
  font-size: .8125rem; font-weight: 700; color: var(--dx-on); background: var(--dx-a); transition: filter .2s, transform .15s;
}
.dex-btn-primary:hover { filter: brightness(1.08); }
.dex-btn-primary:active { transform: scale(.97); }
.dex-btn-ghost {
  display: inline-flex; align-items: center; justify-content: center; gap: .5rem; padding: .5rem 1rem; border-radius: 10px;
  font-size: .8125rem; font-weight: 400; color: #cdd7e3; background: rgba(255,255,255,.04); box-shadow: inset 0 0 0 1px rgba(255,255,255,.08);
  transition: background .2s, color .2s;
}
.dex-btn-ghost:hover { color: #fff; background: color-mix(in oklab, var(--dx-a) 12%, rgba(255,255,255,.04)); }
.dex-icon-btn[aria-disabled="true"] { opacity: .45; cursor: not-allowed; }
.dex-icon-btn[aria-disabled="true"]:hover { color: #cdd7e3; background: rgba(255,255,255,.04); box-shadow: inset 0 0 0 1px rgba(255,255,255,.08); }

@media (prefers-reduced-motion: reduce) {
  .dex-sweep, .dex-blip, .dex-rise, .dex-skel, .dex-dialog[open], .dex-readout, .dex-bob,
  .dex-show-in { animation: none !important; }
  .dex-living *, .dex-panel *, .dex-dialog *, .dex-landing * { transition-duration: 1ms !important; }
}
`

export function DexHomeStyles() {
  return (
    <style href="pk-dex-home" precedence="medium">
      {CSS}
    </style>
  )
}
