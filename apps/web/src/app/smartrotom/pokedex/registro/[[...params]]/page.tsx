"use client"
import { use, useCallback, useEffect, useState, type CSSProperties } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { ArrowRightIcon } from "@boffmedia/ui"
import { usePokemonStore } from "@/stores/pokemonStore"
import { PokemonSprite } from "../../_components/PokemonSprite"
import { DexChromeStyles } from "../../_components/DexChromeStyles"
import { DexHomeStyles } from "../../_components/DexHomeStyles"
import { TypeChips } from "../../_components/ui"
import { formTypes } from "../../_hooks/useCatalogue"
import { useTypeAccent } from "../../_hooks/useTypeAccent"
import { accentStyle, resolveAccent } from "../../_utils/typeAccent"
import { entryLabel } from "../../_utils/entryNames"

/** Silhouette under the radar while the beam sweeps. */
const SCAN_MS = 1500
/** One beam pass that uncovers the colour sprite behind it. */
const REVEAL_MS = 900
/** The identified entry stays on screen this long before the dex opens it. */
const HOLD_MS = 3800

type Phase = "scan" | "reveal" | "done"

/**
 * First registration, opened by the mod (`openDex`, MCEF) when the player scans a Pokémon in
 * game. A Pokédex screen: radar and beam over the silhouette, the beam's last pass uncovers the
 * colour sprite, then the entry is identified — number, name, types — and opens on its own after
 * a visible countdown, or at once with "Ver entrada". Under reduced motion it starts identified.
 */
export default function Registro({ params }: { params: Promise<{ params?: string[] }> }) {
  const t = useTranslations("pokedex")
  const router = useRouter()
  // Params arrive as a promise; reading `.params` straight off it yields undefined.
  const { params: route } = use(params)
  const [pokemonIndex, formIndex] = route ?? []
  const dex = Number(pokemonIndex)
  const form = formIndex ?? "base"
  const [phase, setPhase] = useState<Phase>("scan")
  const invalidatePokedex = usePokemonStore((state) => state.invalidatePokedex)
  const pokemon = usePokemonStore((state) => state.pokemonByDex[dex])
  const types = formTypes(pokemon, form)
  // Neutral while scanning; the screen takes the Pokémon's type colour once it is identified.
  const accent = useTypeAccent(resolveAccent(phase === "scan" ? [] : types))
  const identified = phase === "done"
  const name = pokemon ? entryLabel(t, pokemon.name, form) : `#${dex}`
  const href = `/smartrotom/pokedex/entrada/${pokemonIndex}/${form}`

  const open = useCallback(() => {
    // `openDex` routes here once the mod has registered the encounter, and this is a
    // client-side push — without this the dex would never re-read.
    invalidatePokedex()
    router.push(href)
  }, [invalidatePokedex, router, href])

  useEffect(() => {
    // The catch-all also matches a bare `/registro`, with nothing to reveal.
    if (!pokemonIndex) {
      router.replace("/smartrotom/pokedex")
      return
    }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const timers = still
      ? [setTimeout(() => setPhase("done"), 0), setTimeout(open, HOLD_MS)]
      : [
          setTimeout(() => setPhase("reveal"), SCAN_MS),
          setTimeout(() => setPhase("done"), SCAN_MS + REVEAL_MS),
          setTimeout(open, SCAN_MS + REVEAL_MS + HOLD_MS),
        ]
    return () => timers.forEach(clearTimeout)
  }, [pokemonIndex, open, router])

  const status = phase === "scan" ? t("registro_scanning") : phase === "reveal" ? t("registro_identifying") : t("registro_done")

  return (
    <div
      className="dex-scope dex-accent-root dex-reg"
      data-phase={phase}
      style={{ ...accentStyle(accent), "--reveal": `${REVEAL_MS}ms`, "--hold": `${HOLD_MS}ms` } as CSSProperties}
    >
      <DexChromeStyles />
      <DexHomeStyles />
      <style>{REG_CSS}</style>

      <main className="dex-reg-stage">
        <div className="dex-reg-screen" aria-hidden="true">
          <span className="dex-reg-corner" data-c="tl" />
          <span className="dex-reg-corner" data-c="tr" />
          <span className="dex-reg-corner" data-c="bl" />
          <span className="dex-reg-corner" data-c="br" />
          <div className="dex-disc">
            <div className="dex-sweep" />
          </div>
          <div className="dex-reg-sprite">
            <div className="dex-reg-sil">
              <PokemonSprite id={dex} form={form} palette="none" width={200} height={200} pixelated forceBlack showStatus={false} />
            </div>
            <div className="dex-reg-color">
              <PokemonSprite id={dex} form={form} palette="none" width={200} height={200} pixelated showStatus={false} />
            </div>
          </div>
          <div className="dex-reg-beam" />
          <div className="dex-reg-readout">
            <span className="dex-lcd font-pk-mono">#{String(dex || 0).padStart(4, "0")}</span>
            <span className="flex items-center gap-1.5">
              <span className="dex-reg-led" />
              <span className="dex-lcd font-pk-mono">{identified ? t("registro_lcd_ok") : phase === "reveal" ? t("registro_lcd_id") : t("registro_lcd_scan")}</span>
            </span>
          </div>
        </div>

        <div className="dex-reg-info">
          <p role="status" aria-live="polite" className="m-0 text-[0.8125rem] font-medium text-[color:var(--dx-ink)]">
            {identified ? t("registro_new") : status}
          </p>
          <h1 className="dex-reg-name m-0 font-pk-display font-bold tracking-tight">{identified ? name : t("registro_unknown_name")}</h1>
          <div className="dex-reg-types">{identified && <TypeChips types={types} size="sm" />}</div>
          <p className="dex-reg-done m-0 text-[0.8125rem] text-pk-surface-300">{identified ? t("registro_done") : " "}</p>
          <button type="button" onClick={open} className="dex-reg-go dex-focus" disabled={!identified}>
            {t("registro_view")}
            <ArrowRightIcon className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </main>
    </div>
  )
}

const REG_CSS = `
.dex-reg { position: relative; height: 100%; min-height: 100%; overflow: hidden auto; display: grid; place-items: center; padding: 1.5rem; background: #04070c; }
.dex-reg-stage { display: flex; flex-direction: column; align-items: center; gap: clamp(1rem, 3vh, 1.75rem); width: min(100%, 26rem); }

/* The device screen: scanlines and an inset bezel, like the landing's readouts. */
.dex-reg-screen {
  position: relative; overflow: hidden; width: min(100%, 50vh); aspect-ratio: 1; border-radius: 18px;
  background: repeating-linear-gradient(0deg, rgba(255,255,255,.02) 0 1px, transparent 1px 4px), #070b13;
  box-shadow: inset 0 0 0 1px rgba(255,255,255,.08), inset 0 1px 24px rgba(0,0,0,.65);
  transition: box-shadow .6s var(--dx-ease);
}
.dex-reg[data-phase="done"] .dex-reg-screen { box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--dx-a) 60%, transparent), inset 0 1px 24px rgba(0,0,0,.65); }
/* One ring when the entry is identified, in place of a full-screen flash. */
.dex-reg-screen::after { content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; opacity: 0; box-shadow: inset 0 0 0 2px var(--dx-ink); }
.dex-reg[data-phase="done"] .dex-reg-screen::after { animation: dex-reg-ring .8s var(--dx-ease); }
@keyframes dex-reg-ring { from { opacity: 1; } to { opacity: 0; } }

.dex-reg-corner { position: absolute; z-index: 2; width: 1.5rem; height: 1.5rem; border: 0 solid var(--dx-ink); opacity: .75; transition: border-color .4s; }
.dex-reg-corner[data-c="tl"] { top: .75rem; left: .75rem; border-top-width: 2px; border-left-width: 2px; border-top-left-radius: 6px; }
.dex-reg-corner[data-c="tr"] { top: .75rem; right: .75rem; border-top-width: 2px; border-right-width: 2px; border-top-right-radius: 6px; }
.dex-reg-corner[data-c="bl"] { bottom: .75rem; left: .75rem; border-bottom-width: 2px; border-left-width: 2px; border-bottom-left-radius: 6px; }
.dex-reg-corner[data-c="br"] { bottom: .75rem; right: .75rem; border-bottom-width: 2px; border-right-width: 2px; border-bottom-right-radius: 6px; }
.dex-reg[data-phase="scan"] .dex-reg-corner { animation: dex-reg-lock 1.5s var(--dx-ease) both; }
@keyframes dex-reg-lock { from { transform: scale(1.35); opacity: 0; } to { transform: none; opacity: .75; } }

.dex-reg .dex-disc { --ring: 28px; left: 50%; top: 50%; width: 130%; transform: translate(-50%, -50%); }
.dex-reg .dex-sweep { opacity: .35; transition: opacity .6s; }
.dex-reg[data-phase="done"] .dex-sweep { opacity: 0; }

.dex-reg-sprite { position: absolute; inset: 12%; display: grid; place-items: center; }
.dex-reg-sprite > * { grid-area: 1 / 1; display: grid; place-items: center; }
.dex-reg-color { clip-path: inset(0 0 100% 0); }
.dex-reg[data-phase="reveal"] .dex-reg-color, .dex-reg[data-phase="done"] .dex-reg-color { clip-path: inset(0 0 0 0); transition: clip-path var(--reveal) var(--dx-ease); }
.dex-reg[data-phase="done"] .dex-reg-sprite { animation: dex-reg-settle .55s var(--dx-spring); }
@keyframes dex-reg-settle { from { transform: scale(.94); } to { transform: none; } }

/* The beam sweeps while scanning, makes one pass in step with the reveal, then goes. */
.dex-reg-beam { position: absolute; z-index: 1; left: 6%; right: 6%; top: 10%; height: 2px; border-radius: 2px; background: var(--dx-ink); box-shadow: 0 0 10px color-mix(in oklab, var(--dx-a) 70%, transparent); opacity: 0; }
.dex-reg[data-phase="scan"] .dex-reg-beam { opacity: 1; animation: dex-reg-sweep 1.1s ease-in-out infinite alternate; }
.dex-reg[data-phase="reveal"] .dex-reg-beam { opacity: 1; animation: dex-reg-pass var(--reveal) var(--dx-ease) forwards; }
@keyframes dex-reg-sweep { from { top: 14%; } to { top: 86%; } }
@keyframes dex-reg-pass { from { top: 12%; opacity: 1; } 85% { opacity: 1; } to { top: 88%; opacity: 0; } }

.dex-reg-readout { position: absolute; z-index: 2; left: 1.25rem; right: 1.25rem; bottom: 1.1rem; display: flex; align-items: center; justify-content: space-between; font-size: .75rem; }
.dex-reg-led { width: 6px; height: 6px; border-radius: 50%; background: #fbbf24; }
.dex-reg[data-phase="scan"] .dex-reg-led { animation: dex-reg-blink .7s steps(2) infinite; }
.dex-reg[data-phase="done"] .dex-reg-led { background: #34d399; }
@keyframes dex-reg-blink { 50% { opacity: .2; } }

/* Fixed heights so nothing below moves when the name and types arrive. */
.dex-reg-info { display: flex; flex-direction: column; align-items: center; gap: .5rem; width: 100%; text-align: center; }
.dex-reg-name { min-height: 2.75rem; font-size: clamp(1.75rem, 4.5vh, 2.25rem); line-height: 1.2; color: #75859d; transition: color .4s; }
.dex-reg[data-phase="done"] .dex-reg-name { color: #f2f6fa; animation: dex-reg-up .5s var(--dx-ease); }
.dex-reg-types { display: flex; justify-content: center; min-height: 1.5rem; }
.dex-reg[data-phase="done"] .dex-reg-types, .dex-reg[data-phase="done"] .dex-reg-done { animation: dex-reg-up .5s var(--dx-ease) .08s both; }
.dex-reg-done { min-height: 1.25rem; }
@keyframes dex-reg-up { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }

/* The countdown is the button's own underline: the entry opens when it fills. */
.dex-reg-go {
  position: relative; overflow: hidden; display: inline-flex; align-items: center; gap: .5rem; margin-top: .5rem; padding: .625rem 1.125rem; border-radius: 10px;
  font-size: .875rem; font-weight: 600; color: #f2f6fa; background: rgba(255,255,255,.05);
  box-shadow: inset 0 0 0 1px var(--dx-line); transition: background .2s, opacity .3s;
}
.dex-reg-go:not(:disabled):hover { background: color-mix(in oklab, var(--dx-a) 18%, rgba(255,255,255,.04)); }
.dex-reg-go:disabled { opacity: .5; cursor: default; }
.dex-reg-go::after { content: ""; position: absolute; left: 0; bottom: 0; height: 2px; width: 0; background: var(--dx-ink); }
.dex-reg[data-phase="done"] .dex-reg-go::after { animation: dex-reg-count var(--hold) linear forwards; }
@keyframes dex-reg-count { to { width: 100%; } }

/* Short in-game windows: everything stays on one screen. */
@media (max-height: 560px) {
  .dex-reg { padding: 1rem; }
  .dex-reg-stage { gap: .75rem; }
  .dex-reg-info { gap: .25rem; }
  .dex-reg-go { margin-top: .25rem; padding: .5rem 1rem; }
}

@media (prefers-reduced-motion: reduce) {
  .dex-reg *, .dex-reg *::after { animation: none !important; transition: none !important; }
  .dex-reg-beam, .dex-reg .dex-sweep { display: none; }
  .dex-reg[data-phase="done"] .dex-reg-go::after { width: 100%; opacity: .5; }
}
`
