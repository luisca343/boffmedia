"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { usePcNames } from "../_hooks/usePcNames"
import { usePokemonStore } from "@/stores/pokemonStore"
import type { Pokemon } from "@/types/Pokemon"
import { useMons } from "../_hooks/queries"
import { planOrganize, useMoveQueue } from "../_hooks/useMoveQueue"
import { useOnline } from "../_hooks/useOnline"
import { useNuevo } from "../_hooks/useNuevo"
import { usePcSection } from "../_hooks/usePcSection"
import { locId, usePcUi } from "../_stores/pcUiStore"
import type { Mon } from "../_types/pc.types"
import { boxName } from "../_utils/boxMeta"
import { POKEMON_PER_BOX } from "../_utils/constants"
import { genOf, isShiny, typesOf } from "../_utils/derive"
import { OrganizePreview } from "./OrganizePreview"
import { Bar, Button, Icon, Kbd, Sprite, type IconName } from "./ui"

type OrganizeMode = "dex" | "type" | "gen" | "level" | "shiny"

const ORGANIZE: Array<{ mode: OrganizeMode; icon: IconName }> = [
  { mode: "dex", icon: "list" },
  { mode: "type", icon: "grid" },
  { mode: "gen", icon: "layers" },
  { mode: "level", icon: "sort" },
  { mode: "shiny", icon: "sparkles" },
]

/** The order the box should end up in. Packed: the Pokémon first, empties after. */
function desiredOrder(
  mode: OrganizeMode,
  contents: (Mon | null)[],
  speciesByDex: Record<number, Pokemon>,
): (Mon | null)[] {
  const list = contents.filter((m): m is Mon => m !== null)
  const byDex = (a: Mon, b: Mon) => a.pokemon.dex - b.pokemon.dex
  const firstType = (m: Mon) => typesOf(m.pokemon, speciesByDex)[0] ?? "zzz"

  const sorted = [...list]
  switch (mode) {
    case "dex":
      sorted.sort(byDex)
      break
    case "type":
      sorted.sort((a, b) => firstType(a).localeCompare(firstType(b)) || byDex(a, b))
      break
    case "gen":
      sorted.sort((a, b) => genOf(a.pokemon.dex) - genOf(b.pokemon.dex) || byDex(a, b))
      break
    case "level":
      sorted.sort((a, b) => b.pokemon.level - a.pokemon.level || byDex(a, b))
      break
    case "shiny":
      sorted.sort(
        (a, b) => Number(isShiny(b.pokemon)) - Number(isShiny(a.pokemon)) || byDex(a, b),
      )
      break
  }

  return Array.from({ length: POKEMON_PER_BOX }, (_, i) => sorted[i] ?? null)
}

export interface BoxToolsProps {
  /** The active box: what Organizar, Fondo and Compartir act on. */
  box: number
  contents: (Mon | null)[]
  /** `usePcMove().undo`, owned by the parent. */
  onUndo: () => void
  onTheme: (box: number) => void
  onShare: (box: number) => void
  onOpenOverview: () => void
  /** How many Pokémon the search or filters match across all boxes; 0 when none is active. */
  matchCount: number
}

const ROW = "flex min-h-[2.625rem] flex-none flex-wrap items-center gap-1.5 px-3.5 pt-2.5"

// Labels follow the board column's width (PCBoard is the container), not the window's:
// at 1024 with the inspector open the column is ~400px, with it closed ~750px.
const LABEL_WIDE = "[@container(max-width:879px)]:hidden"
const LABEL_UNDO = "[@container(max-width:799px)]:hidden"
const LABEL = "[@container(max-width:679px)]:hidden"
const NARROW_OFF = "[@container(max-width:519px)]:hidden"

/**
 * The strip above the stage. It has one of three faces: the tools; a queue running
 * (one progress row whoever started it); or a Pokémon in hand and where to put it.
 */
export function BoxTools({ box, contents, onUndo, onTheme, onShare, onOpenOverview, matchCount }: BoxToolsProps) {
  const t = useTranslations("pc")
  const names = usePcNames()
  const online = useOnline()
  const { go } = usePcSection()
  const { mons } = useMons()
  const speciesByDex = usePokemonStore((s) => s.pokemonByDex)
  const { run, cancel, progress, isRunning } = useMoveQueue()

  const boxMeta = usePcUi((s) => s.boxMeta)
  const hand = usePcUi((s) => s.hand)
  const setHand = usePcUi((s) => s.setHand)
  const lastUndo = usePcUi((s) => s.undo[s.undo.length - 1])
  const moveNotice = usePcUi((s) => s.moveNotice)
  const dualMode = usePcUi((s) => s.dualMode)
  const toggleDual = usePcUi((s) => s.toggleDual)
  const nuevoHighlight = usePcUi((s) => s.nuevoHighlight)
  const toggleNuevoHighlight = usePcUi((s) => s.toggleNuevoHighlight)
  const nuevo = useNuevo()

  const name = boxName(boxMeta, box)
  const count = contents.filter(Boolean).length

  const held = useMemo(() => {
    if (!hand) return null
    const id = locId(hand)
    return mons.find((m) => locId(m.loc) === id) ?? null
  }, [hand, mons])

  const [menu, setMenu] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const organizeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!menu) return
    const onDown = (e: Event) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false)
    }
    window.addEventListener("pointerdown", onDown)
    return () => window.removeEventListener("pointerdown", onDown)
  }, [menu])

  const sortLabel: Record<OrganizeMode, string> = {
    dex: t("box.sortDex"),
    type: t("box.sortType"),
    gen: t("box.sortGen"),
    level: t("box.sortLevel"),
    shiny: t("box.sortShiny"),
  }

  // The plan is rebuilt from the live box every render, so Aplicar never sends moves
  // computed against a box that has changed since the preview opened.
  const [previewMode, setPreviewMode] = useState<OrganizeMode | null>(null)
  const preview = useMemo(() => {
    if (!previewMode) return null
    const after = desiredOrder(previewMode, contents, speciesByDex)
    return { after, moves: planOrganize(box, contents, after) }
  }, [previewMode, box, contents, speciesByDex])

  const apply = async () => {
    if (isRunning || !preview || !previewMode) return
    const { moves } = preview
    setPreviewMode(null)
    // The moved slots flash; no toast.
    await run(moves, t("organize.running", { box: name }), t("organize.undoLabel", { box: name }))
  }

  if (progress) {
    return (
      <div role="status" aria-live="polite" className={`${ROW} gap-2.5`}>
        <b className="whitespace-nowrap text-[0.84375rem] font-semibold">{progress.label}</b>
        <span className="min-w-0 truncate text-[0.8125rem] text-pc-fg-muted pcq-999:hidden">{t("tools.queueHint")}</span>
        <Bar pct={(progress.done / progress.total) * 100} tone="rgb(var(--pc-accent))" height={6} className="w-36 flex-none" />
        <span className="flex-none font-pc-mono text-[0.6875rem] text-pc-fg-muted">
          {t("tools.progress", { done: progress.done, total: progress.total })}
        </span>
        <span className="flex-1" />
        <Button variant="neutral" size="sm" onClick={cancel}>
          {t("common.cancel")}
        </Button>
      </div>
    )
  }

  if (hand && held) {
    return (
      <div role="status" aria-live="polite" className={`${ROW} gap-2.5`}>
        <Sprite dex={held.pokemon.dex} form={held.pokemon.form} palette={held.pokemon.palette} className="h-7 w-7 flex-none" />
        <b className="whitespace-nowrap text-[0.84375rem] font-semibold">
          {t("tools.inHand", { name: names.pokemonName(held.pokemon) })}
        </b>
        <span className="min-w-0 truncate text-[0.8125rem] text-pc-fg-muted pcq-999:hidden">{t("tools.handHint")}</span>
        <span className="flex-1" />
        <Button variant="neutral" size="sm" onClick={() => setHand(null)}>
          {t("tools.drop")}
          <span className="pcq-699:hidden">
            <Kbd>Esc</Kbd>
          </span>
        </Button>
      </div>
    )
  }

  const undoTitle = lastUndo ? t("tools.undoTitle", { name: lastUndo.label }) : t("tools.nothingToUndo")

  return (
    <>
      <div className={ROW}>
        <Button
          variant="neutral"
          size="sm"
          disabled={!lastUndo}
          onClick={onUndo}
          aria-label={undoTitle}
          title={undoTitle}
        >
          <Icon name="undo" size={14} />
          <span className={`max-w-[8.5rem] truncate ${matchCount > 0 ? LABEL_WIDE : LABEL_UNDO}`}>
            {lastUndo ? t("tools.undo", { name: lastUndo.label }) : t("tools.nothingToUndo")}
          </span>
        </Button>

        <span aria-hidden className="mx-1 h-5 w-px flex-none bg-pc-line-strong" />

        <div ref={menuRef} className="relative">
          <Button
            ref={organizeRef}
            variant="neutral"
            size="sm"
            active={menu}
            disabled={count < 2 || !online}
            aria-haspopup="menu"
            aria-expanded={menu}
            onClick={() => setMenu((m) => !m)}
          >
            <Icon name="wand" size={14} />
            {t("tools.organize")}
          </Button>

          {menu && (
            <div
              role="menu"
              onKeyDown={(e) => {
                if (e.key !== "Escape") return
                e.stopPropagation()
                setMenu(false)
                organizeRef.current?.focus()
              }}
              className="absolute left-0 top-9 z-30 w-[13.125rem] animate-pc-slide-up rounded-xl border border-pc-line-strong bg-pc-panel-solid p-[0.4375rem] shadow-[0_24px_60px_-20px_rgb(0_0_0_/_.8)] motion-reduce:animate-none"
            >
              <div className="px-2 pb-1.5 pt-1 text-xs font-semibold text-pc-fg-muted">
                {t("organize.by")}
              </div>
              {ORGANIZE.map(({ mode, icon }) => (
                <Button
                  key={mode}
                  variant="ghost"
                  role="menuitem"
                  onClick={() => {
                    setMenu(false)
                    setPreviewMode(mode)
                  }}
                  className="w-full justify-start"
                >
                  <Icon name={icon} size={14} className="text-pc-fg-subtle" />
                  {sortLabel[mode]}
                </Button>
              ))}
            </div>
          )}
        </div>

        <Button variant="neutral" size="sm" aria-label={t("tools.background")} title={t("tools.background")} onClick={() => onTheme(box)}>
          <Icon name="palette" size={14} />
          <span className={LABEL}>{t("tools.background")}</span>
        </Button>

        <span className={`pcq-699:hidden pcq-999:pcig:hidden ${NARROW_OFF}`}>
          <Button variant="neutral" size="sm" active={dualMode} aria-pressed={dualMode} onClick={toggleDual}>
            <Icon name="columns" size={14} />
            {t("tools.dual")}
          </Button>
        </span>

        <Button variant="neutral" size="sm" aria-label={t("tools.share")} title={t("tools.share")} onClick={() => onShare(box)}>
          <Icon name="share" size={14} />
          <span className={LABEL}>{t("tools.share")}</span>
        </Button>

        {/* Game compact: the NUEVO banner folds into this row. */}
        {nuevo.enabled && nuevo.count > 0 && (
          <span className="hidden min-w-0 flex-none items-center gap-1.5 pcig:flex">
            <span className="flex-none rounded bg-pc-accent px-1.5 text-[0.6875rem] font-bold leading-4 text-pc-bg">
              {t("nuevo.mark")} {nuevo.count}
            </span>
            <Button variant="neutral" size="sm" active={nuevoHighlight} aria-pressed={nuevoHighlight} onClick={toggleNuevoHighlight}>
              {t("nuevo.highlightShort")}
            </Button>
          </span>
        )}

        <span className="flex-1" />

        {matchCount > 0 && (
          <Button variant="soft" size="sm" onClick={() => go("coleccion")}>
            <Icon name="list" size={14} />
            <span className={`pcq-699:hidden pcq-999:pcig:hidden ${LABEL_WIDE}`}>{t("tools.viewAll")}</span>
            <span className="font-pc-mono">{matchCount}</span>
          </Button>
        )}

        <Button variant="neutral" size="sm" aria-label={t("tools.allBoxes")} title={t("tools.allBoxes")} onClick={onOpenOverview}>
          <Icon name="grid" size={14} />
          <span className={LABEL}>{t("tools.allBoxes")}</span>
        </Button>
      </div>

      {nuevo.enabled && nuevo.count > 0 && (
        <div className="mx-3.5 mt-2 flex flex-none flex-nowrap items-center gap-2 rounded-pc-sm border border-pc-accent/40 pcig:hidden bg-pc-accent/[.1] px-3 py-1.5 text-[0.8125rem]">
          <b className="min-w-0 font-semibold leading-snug text-pc-fg [text-wrap:pretty]">{t("nuevo.line", { count: nuevo.count })}</b>
          <span className="flex-1" />
          <Button variant="neutral" size="sm" active={nuevoHighlight} aria-pressed={nuevoHighlight} onClick={toggleNuevoHighlight} className="flex-none">
            {nuevoHighlight ? t("nuevo.highlightOff") : t("nuevo.highlightOn")}
          </Button>
        </div>
      )}

      {preview && previewMode && (
        <OrganizePreview
          boxName={name}
          orderLabel={sortLabel[previewMode]}
          before={contents.slice(0, POKEMON_PER_BOX)}
          after={preview.after}
          moveCount={preview.moves.length}
          onApply={() => void apply()}
          onBack={() => {
            setPreviewMode(null)
            setMenu(true)
          }}
          onClose={() => setPreviewMode(null)}
        />
      )}

      {moveNotice === "slow" && (
        <div
          role="status"
          className="mx-3.5 mt-2 flex flex-none items-center gap-2 rounded-pc-sm border border-pc-warn/40 bg-pc-warn/[.1] px-3 py-1.5 text-xs text-pc-fg"
        >
          <Icon name="info" size={14} className="flex-none text-pc-warn" />
          {t("tools.slow")}
        </div>
      )}
    </>
  )
}
