/**
 * Styles for the Pokédex home that Tailwind classes cannot express: the radar
 * (repeating rings + conic sweep), rarity-tier tints via `--tier`, type tiles via
 * `--t`, `color-mix()` tints of the live accent, the goal dialog backdrop, and the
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

/* ── Radar hero ─────────────────────────────────────────────────────── */
.dex-radar {
  position: relative; isolation: isolate; overflow: hidden; border-radius: 22px;
  background:
    radial-gradient(720px 340px at 8% -18%, color-mix(in oklab, var(--dx-a) 30%, transparent), transparent 70%),
    radial-gradient(560px 280px at 100% 115%, color-mix(in oklab, var(--dx-b) 18%, transparent), transparent 70%),
    linear-gradient(180deg, rgba(13,19,32,.97), rgba(7,11,20,.97));
  box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--dx-a) 20%, rgba(255,255,255,.06));
  transition: box-shadow .42s ease;
}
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
.dex-countdown { position: relative; display: grid; place-items: center; width: 38px; height: 38px; flex-shrink: 0; }
.dex-countdown > .dex-countdown-ring { position: absolute; inset: 0; transform: rotate(-90deg); }
.dex-countdown-track { stroke: rgba(255,255,255,.08); }
.dex-countdown-arc { stroke: var(--dx-a); transition: stroke-dashoffset 1s linear, stroke .42s; }

/* Segmented rarity filter */
.dex-seg { display: inline-flex; gap: 2px; padding: 3px; border-radius: 11px; background: rgba(255,255,255,.035); box-shadow: inset 0 0 0 1px rgba(255,255,255,.06); }
.dex-seg > button {
  display: inline-flex; align-items: center; gap: .5rem; padding: .25rem .75rem; border-radius: 8px;
  font-size: .75rem; font-weight: 400; color: #97a6bb; white-space: nowrap; transition: color .2s, background .2s;
}
.dex-seg > button:hover { color: #f2f6fa; background: rgba(255,255,255,.04); }
.dex-seg > button[aria-pressed="true"] { color: var(--dx-on); background: var(--dx-a); }
.dex-seg-n { font-size: .75rem; font-variant-numeric: tabular-nums; opacity: .75; }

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
.dex-stage-sprite { position: absolute; left: 50%; bottom: 21%; transform: translateX(-50%); filter: drop-shadow(0 16px 14px rgba(0,0,0,.5)); }
.dex-stage[data-unseen="true"] .dex-stage-sprite img { filter: brightness(0) drop-shadow(0 0 1px color-mix(in oklab, var(--dx-a) 90%, #fff)); }

/* Rarity tiers: --tier is set inline from RARITY_META */
.dex-tier-pill {
  display: inline-flex; align-items: center; gap: .5rem; padding: .125rem .5rem; border-radius: 999px;
  font-size: .75rem; font-weight: 700; color: var(--tier);
  background: color-mix(in oklab, var(--tier) 15%, rgba(5,8,14,.6));
  box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--tier) 42%, transparent);
}

.dex-spawn-tile {
  position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px; min-width: 0;
  padding: .625rem .4375rem .5rem; border-radius: 14px;
  background: radial-gradient(96px 70px at 50% 12%, color-mix(in oklab, var(--tier) 24%, transparent), transparent 72%), rgba(255,255,255,.022);
  box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--tier) 20%, rgba(255,255,255,.04));
  transition: box-shadow .2s, background .2s;
}
.dex-spawn-tile:hover { background: radial-gradient(96px 70px at 50% 12%, color-mix(in oklab, var(--tier) 32%, transparent), transparent 72%), rgba(255,255,255,.04); box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--tier) 58%, transparent); }
.dex-spawn-tile:focus-visible { outline: 2px solid var(--tier); outline-offset: 2px; }
.dex-new-badge {
  position: absolute; top: 4px; right: 4px; display: inline-flex; align-items: center;
  padding: 0 6px; border-radius: 999px; font-size: .75rem; font-weight: 700; line-height: 1.4;
  color: var(--tier-ink, #0b111c); background: var(--tier);
}
.dex-caught-mark { position: absolute; top: 6px; left: 6px; color: #34d399; opacity: .9; }
.dex-caught-mark[data-shiny="true"] { color: #f0abfc; }
.dex-rise { animation: dex-rise .5s var(--dx-ease) both; animation-delay: calc(var(--i, 0) * 34ms); }

/* ── Collection ─────────────────────────────────────────────────────── */
.dex-gen {
  position: relative; isolation: isolate; overflow: hidden; display: flex; flex-direction: column; gap: .5rem;
  padding: .75rem; border-radius: 14px;
  background: rgba(255,255,255,.024); box-shadow: inset 0 0 0 1px rgba(255,255,255,.06);
  transition: background .2s, box-shadow .2s;
}
.dex-gen:hover { background: color-mix(in oklab, var(--dx-a) 9%, rgba(255,255,255,.024)); box-shadow: inset 0 0 0 1px var(--dx-line); }
.dex-gen[data-complete="true"] { box-shadow: inset 0 0 0 1px color-mix(in oklab, #facc15 55%, transparent); }
.dex-meter { position: relative; height: 6px; border-radius: 999px; overflow: hidden; background: rgba(255,255,255,.06); }
.dex-meter-seen, .dex-meter-caught { position: absolute; inset: 0 auto 0 0; border-radius: inherit; transition: width .9s var(--dx-ease); }
.dex-meter-seen { background: repeating-linear-gradient(135deg, rgba(205,215,227,.34) 0 3px, rgba(205,215,227,.16) 3px 6px); }
.dex-meter-caught { background: var(--dx-a); }

.dex-type {
  --t: #9fa19f;
  position: relative; display: flex; align-items: center; gap: .5rem; min-width: 0; padding: .5rem; border-radius: 12px;
  background: linear-gradient(135deg, color-mix(in oklab, var(--t) 15%, transparent), transparent 75%), rgba(255,255,255,.018);
  box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--t) 22%, transparent);
  transition: background .2s, box-shadow .2s;
}
.dex-type:hover { background: linear-gradient(135deg, color-mix(in oklab, var(--t) 28%, transparent), transparent 80%), rgba(255,255,255,.03); box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--t) 50%, transparent); }
.dex-type:focus-visible { outline: 2px solid var(--t); outline-offset: 2px; }
.dex-type[data-done="true"] { box-shadow: inset 0 0 0 1px var(--t); }
.dex-type[data-empty="true"] { filter: saturate(.35); }
.dex-type-ring { position: relative; display: grid; place-items: center; width: 34px; height: 34px; flex-shrink: 0; }
.dex-type-ring > svg { position: absolute; inset: 0; transform: rotate(-90deg); }
.dex-type-ring .arc { stroke: var(--t); transition: stroke-dasharray .9s var(--dx-ease); }
.dex-type-ring .track { stroke: rgba(255,255,255,.08); }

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
  .dex-sweep, .dex-blip, .dex-rise, .dex-skel, .dex-dialog[open] { animation: none !important; }
  .dex-radar *, .dex-home-section *, .dex-panel *, .dex-dialog * { transition-duration: 1ms !important; }
}
`

export function DexHomeStyles() {
  return (
    <style href="pk-dex-home" precedence="medium">
      {CSS}
    </style>
  )
}
