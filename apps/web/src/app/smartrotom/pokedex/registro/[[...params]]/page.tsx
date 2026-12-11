"use client"
import { use, useCallback, useEffect, useId, useRef, useState, type CSSProperties } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { ArrowRightIcon } from "@boffmedia/ui"
import { usePokedexData } from "@/hooks/usePokedexData"
import { usePokemonStore } from "@/stores/pokemonStore"
import { PokemonSprite } from "../../_components/PokemonSprite"
import { DexChromeStyles } from "../../_components/DexChromeStyles"
import { DexHomeStyles } from "../../_components/DexHomeStyles"
import { VoiceLine } from "../../_components/VoiceLine"
import type { EyesState } from "../../_components/DexBrand"
import { TypeChips } from "../../_components/ui"
import { PokedexStatus } from "../../dexUtils"
import { formTypes, useCatalogue } from "../../_hooks/useCatalogue"
import { formName as normalForm, hasForm, useDexBreakdown } from "../../_hooks/useDexBreakdown"
import { useTypeAccent } from "../../_hooks/useTypeAccent"
import { accentStyle, resolveAccent, type Accent } from "../../_utils/typeAccent"
import { entryLabel } from "../../_utils/entryNames"
import { regionName } from "../../_utils/generation"

/** Silhouette under the radar while the beam sweeps. */
const SCAN_MS = 1500
/** One beam pass that uncovers the colour sprite behind it. */
const REVEAL_MS = 900
/** How long the finished screen waits before opening the entry by itself (the pre-redesign value). */
const HOLD_MS = 3800
/** A shiny registration takes the shiny colours (the same pink the Variocolor mark uses elsewhere). */
const SHINY_ACCENT: Accent = { primary: "#f0abfc", secondary: "#e879f9" }

type Phase = "scan" | "reveal" | "done"
const identifiedNow = (phase: Phase) => phase === "done"
type Kind = "entry" | "form" | "again" | "plain"

/** What the player had before this registration, read once from the dex as it was when the screen opened. */
type Before = { speciesCaught: boolean; formCaught: boolean; gen: number; genCaught: number; genTotal: number }

const EYES: Record<Phase, EyesState> = { scan: "normal", reveal: "blink", done: "wide" }

/**
 * Registration, opened by the mod (`openDex`, MCEF) when the player scans a Pokémon in game. Full
 * screen, no band. Radar and beam over the silhouette, the beam's last pass uncovers the colour
 * sprite, then the entry is identified. The voice line speaks in every phase; "Saltar" jumps to the
 * end; at the end the entry opens by itself after HOLD_MS with a visible countdown, or at once with
 * Ver entrada; Seguir explorando, or any press, key or scroll on the screen, cancels the auto-open.
 * Under reduced motion it starts identified, with no scan (the timer still runs).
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
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  // Seconds left before the entry opens by itself; null once the player has touched the screen.
  const [held, setHeld] = useState(false)
  const [left, setLeft] = useState<number | null>(null)
  // The countdown shows from the very frame the identification ends, not one effect later.
  const shownLeft = identifiedNow(phase) && !held ? (left ?? Math.ceil(HOLD_MS / 1000)) : null
  const viewRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  useCatalogue()
  const invalidatePokedex = usePokemonStore((state) => state.invalidatePokedex)
  const pokemon = usePokemonStore((state) => state.pokemonByDex[dex])
  const { getPokemonStatus } = usePokedexData()
  const { breakdown } = useDexBreakdown()
  const types = formTypes(pokemon, form)
  const shiny = getPokemonStatus(dex, normalForm(form)) === PokedexStatus.SHINY
  const identified = phase === "done"
  // Neutral while scanning; the screen takes the Pokémon's type colour (or the shiny colours) once it is identified.
  const accent = useTypeAccent(phase === "scan" ? resolveAccent([]) : shiny ? SHINY_ACCENT : resolveAccent(types))
  const name = pokemon ? entryLabel(t, pokemon.name, form) : `#${dex}`
  const href = `/smartrotom/pokedex/entrada/${pokemonIndex}/${form}`

  // The dex as it was before the registration reached it (the store re-reads only when this screen is left).
  const [before, setBefore] = useState<Before | null>(null)
  useEffect(() => {
    if (before || !breakdown || !pokemon) return
    const gen = Number(pokemon.generation) || 0
    const stat = breakdown.gens.find((g) => g.gen === gen)
    setBefore({
      speciesCaught: breakdown.caughtDex.has(dex),
      formCaught: hasForm(breakdown.caughtForms, pokemon, normalForm(form)),
      gen,
      genCaught: stat?.caught ?? 0,
      genTotal: stat?.total ?? 0,
    })
  }, [before, breakdown, pokemon, dex, form])
  const kind: Kind = !before ? "plain" : !before.speciesCaught ? "entry" : !before.formCaught ? "form" : "again"

  const leave = useCallback(
    (to: string) => {
      // `openDex` routes here once the mod has registered the encounter, and this is a
      // client-side push: without this the dex would never re-read.
      invalidatePokedex()
      router.push(to)
    },
    [invalidatePokedex, router],
  )

  const skip = useCallback(() => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    setPhase("done")
  }, [])

  useEffect(() => {
    // The catch-all also matches a bare `/registro`, with nothing to reveal.
    if (!pokemonIndex) {
      router.replace("/smartrotom/pokedex")
      return
    }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    timers.current = still
      ? [setTimeout(() => setPhase("done"), 0)]
      : [setTimeout(() => setPhase("reveal"), SCAN_MS), setTimeout(() => setPhase("done"), SCAN_MS + REVEAL_MS)]
    return () => timers.current.forEach(clearTimeout)
  }, [pokemonIndex, router])

  // The finished screen counts down and opens the entry; any interaction (after the identification) stops it.
  useEffect(() => {
    if (!identified || held) {
      setLeft(null)
      return
    }
    const deadline = Date.now() + HOLD_MS
    setLeft(Math.ceil(HOLD_MS / 1000))
    const tick = window.setInterval(() => {
      const ms = deadline - Date.now()
      if (ms <= 0) {
        window.clearInterval(tick)
        leave(href)
        return
      }
      setLeft(Math.ceil(ms / 1000))
    }, 250)
    return () => window.clearInterval(tick)
  }, [identified, held, leave, href])
  const hold = () => {
    if (identified) setHeld(true)
  }

  // The end of the sequence is where the player acts: focus lands on Ver entrada.
  useEffect(() => {
    if (identified) viewRef.current?.focus({ preventScroll: true })
  }, [identified])

  const voice =
    phase === "scan"
      ? t("registro.voice.scan")
      : phase === "reveal"
        ? t("registro.voice.reveal")
        : shiny
          ? t("registro.voice.shiny", { name })
          : t(`registro.voice.${kind}`, { name })
  const region = before && before.gen > 0 ? regionName(t, before.gen) : null
  const card = identified && kind === "entry" ? t("registro.plusOne") : ""
  const cardCount = identified && kind === "entry" && before && before.genTotal > 0 ? t("registro.regionCount", { region: region ?? t("registro.regionFallback"), caught: before.genCaught + 1, total: before.genTotal }) : ""

  return (
    <div
      className="dex-scope dex-accent-root dex-reg"
      data-phase={phase}
      data-shiny={shiny && identified ? "" : undefined}
      onPointerDownCapture={hold}
      onKeyDownCapture={hold}
      onWheelCapture={hold}
      style={{ ...accentStyle(accent), "--reveal": `${REVEAL_MS}ms` } as CSSProperties}
    >
      <DexChromeStyles />
      <DexHomeStyles />
      <style>{REG_CSS}</style>

      <section aria-labelledby={titleId} className="dex-reg-stage">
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
              <PokemonSprite id={dex} form={form} palette={shiny ? "shiny" : "none"} width={200} height={200} pixelated showStatus={false} />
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
          <VoiceLine state={EYES[phase]} role="status" className="dex-reg-voice">
            {voice}
          </VoiceLine>
          <h1 id={titleId} className="dex-reg-name m-0 font-pk-display font-bold tracking-tight">
            {identified ? name : t("registro_unknown_name")}
          </h1>
          <div className="dex-reg-types">{identified && <TypeChips types={types} size="sm" />}</div>
          <p className="dex-reg-done m-0 flex flex-wrap items-baseline justify-center gap-x-2 text-[0.8125rem] text-pk-tx-2">
            {card && <b className="font-semibold text-[color:var(--dx-ink)]">{card}</b>}
            {cardCount && <span className="tabular-nums">{cardCount}</span>}
            {identified && shiny && <b className="font-semibold text-[color:var(--dx-ink)]">{t("registro.shinyWord")}</b>}
          </p>
          <div className="dex-reg-actions">
            <button ref={viewRef} type="button" onClick={() => leave(href)} className="dex-reg-go dex-focus" hidden={!identified}>
              {t("registro_view")}
              <ArrowRightIcon className="h-4 w-4" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => leave("/smartrotom/pokedex")} className="dex-reg-go dex-reg-keep dex-focus" hidden={!identified}>
              {t("registro.keepExploring")}
            </button>
            <button type="button" onClick={skip} className="dex-reg-skip dex-focus" hidden={identified}>
              {t("registro.skip")}
            </button>
          </div>
          <p className="dex-reg-count m-0 text-[0.8125rem] tabular-nums text-pk-tx-2">
            {shownLeft !== null && (
              <>
                <span className="sr-only" role="status">{t("registro.opening", { s: Math.ceil(HOLD_MS / 1000) })}</span>
                <span aria-hidden="true">{t("registro.opening", { s: shownLeft })}</span>
              </>
            )}
          </p>
        </div>
      </section>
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
.dex-reg-count { min-height: 1.25rem; }
@keyframes dex-reg-up { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }

/* The two ways out sit in one row of fixed height, so nothing moves when they enable. */
.dex-reg-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: .5rem; min-height: 2.75rem; margin-top: .5rem; }
.dex-reg-actions .dex-reg-go { margin-top: 0; }
.dex-reg-voice { max-width: 100%; justify-content: center; text-align: left; min-height: 2.25rem; }
.dex-reg-skip { display: inline-flex; align-items: center; min-height: 2rem; padding: 0 .875rem; border-radius: 8px; font-size: .875rem; font-weight: 600; color: var(--dx-ink); background: transparent; box-shadow: inset 0 0 0 1px var(--dx-line); transition: background .2s; }
.dex-reg-skip:hover { background: color-mix(in oklab, var(--dx-a) 14%, transparent); }
.dex-reg-skip[hidden], .dex-reg-go[hidden] { display: none; }
.dex-reg[data-shiny] .dex-reg-screen { box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--dx-a) 80%, transparent), inset 0 0 28px color-mix(in oklab, var(--dx-a) 22%, transparent); }
.dex-reg-go {
  position: relative; overflow: hidden; display: inline-flex; align-items: center; gap: .5rem; padding: .625rem 1.125rem; border-radius: 10px;
  font-size: .875rem; font-weight: 600; color: #f2f6fa; background: rgba(255,255,255,.05);
  box-shadow: inset 0 0 0 1px var(--dx-line); transition: background .2s, opacity .3s;
}
.dex-reg-go:not(:disabled):hover { background: color-mix(in oklab, var(--dx-a) 18%, rgba(255,255,255,.04)); }

/* Short in-game windows: everything stays on one screen. */
@media (max-height: 560px) {
  .dex-reg { padding: 1rem; }
  .dex-reg-stage { gap: .5rem; }
  .dex-reg-screen { width: min(100%, 36vh); }
  .dex-reg-sil, .dex-reg-color { transform: scale(.65); transform-origin: 0 0; }
  .dex-reg-name { min-height: 2.25rem; font-size: 1.5rem; }
  .dex-reg-info { gap: .125rem; }
  .dex-reg-actions { margin-top: .125rem; }
  .dex-reg-go { margin-top: .25rem; padding: .5rem 1rem; }
}

@media (prefers-reduced-motion: reduce) {
  .dex-reg *, .dex-reg *::after { animation: none !important; transition: none !important; }
  .dex-reg-beam, .dex-reg .dex-sweep { display: none; }
}
`
