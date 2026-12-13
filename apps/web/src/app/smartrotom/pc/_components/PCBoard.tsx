"use client"

import { useCallback, useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { useBoxGrid, useMons } from "../_hooks/queries"
import { useDragLayer } from "../_hooks/useDrag"
import { useOnline } from "../_hooks/useOnline"
import { usePcUi } from "../_stores/pcUiStore"
import type { Mon, SlotLoc } from "../_types/pc.types"
import { TOTAL_BOXES } from "../_utils/constants"
import { BoxPanel } from "./BoxPanel"
import { BoxTools } from "./BoxTools"
import { Dock } from "./Dock"
import { HoverCard } from "./HoverCard"
import { OfflineBanner } from "./OfflineBanner"
import { StateScreen } from "./StateScreen"
import { ThemePicker } from "./ThemePicker"
import { Button } from "./ui"

export interface PCBoardProps {
  /** locIds the filters dim in place; `null` when nothing is filtering. */
  dimmed: ReadonlySet<string> | null
  /** `usePcMove().move`, owned by the page. */
  onMove: (from: SlotLoc, to: SlotLoc) => void
  /** `usePcMove().undo`. */
  onUndo: () => void
  onOpenOverview: () => void
  onShareBox: (box: number) => void
}

interface HoverState {
  mon: Mon
  rect: DOMRect
}

/**
 * The Cajas stage: tools above, the open box (or two) in the middle, the party dock
 * below. Filters dim slots where they are, so there is no results view to swap in.
 */
export function PCBoard({ dimmed, onMove, onUndo, onOpenOverview, onShareBox }: PCBoardProps) {
  const t = useTranslations("pc")
  const { mons, isLoading, error } = useMons()
  const boxes = useBoxGrid(mons)
  const online = useOnline()
  const { drag } = useDragLayer()

  const activeBox = usePcUi((s) => s.activeBox)
  const secondaryBox = usePcUi((s) => s.secondaryBox)
  const dualMode = usePcUi((s) => s.dualMode)
  const clearFilters = usePcUi((s) => s.clearFilters)

  const [hover, setHover] = useState<HoverState | null>(null)
  const [themeBox, setThemeBox] = useState<number | null>(null)

  const dragging = !!drag?.active

  // The card is a peek, not a second cursor: it goes away the moment a drag starts.
  useEffect(() => {
    if (dragging) setHover(null)
  }, [dragging])

  const onHover = useCallback(
    (mon: Mon | null, el: HTMLElement | null) => {
      if (dragging || !mon || !el) {
        setHover(null)
        return
      }
      setHover({ mon, rect: el.getBoundingClientRect() })
    },
    [dragging],
  )

  const showDual = dualMode && secondaryBox != null && secondaryBox !== activeBox
  const nextBox = (activeBox + 1) % TOTAL_BOXES
  const storageEmpty = !isLoading && !error && !mons.some((m) => m.loc.kind === "box")
  const matchCount = dimmed ? mons.length - dimmed.size : 0

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col [container-type:inline-size]">
      {(!online || error) && <OfflineBanner />}

      <BoxTools
        box={activeBox}
        contents={boxes[activeBox] ?? []}
        onUndo={onUndo}
        onTheme={setThemeBox}
        onShare={onShareBox}
        onOpenOverview={onOpenOverview}
        matchCount={dimmed ? matchCount : 0}
      />

      {dimmed && (
        <div role="status" className="flex flex-none items-center gap-2 px-3.5 pt-2 text-xs text-pc-fg-muted">
          <b className="font-mono text-pc-accent">{matchCount}</b>
          {t("filters.matchCount", { count: matchCount })}
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            {t("common.clear")}
          </Button>
        </div>
      )}

      <div className="flex min-h-0 flex-1 gap-3 px-3.5 pt-2.5">
        {storageEmpty ? (
          <StateScreen icon="boxes" title={t("emptyStorage.title")} body={t("emptyStorage.body")} />
        ) : (
          <>
            <BoxPanel
              box={activeBox}
              contents={boxes[activeBox] ?? []}
              loading={isLoading}
              dimmed={dimmed ?? undefined}
              onHover={onHover}
              onMove={onMove}
            />
            {showDual ? (
              <BoxPanel
                box={secondaryBox}
                contents={boxes[secondaryBox] ?? []}
                secondary
                loading={isLoading}
                dimmed={dimmed ?? undefined}
                onHover={onHover}
                onMove={onMove}
              />
            ) : (
              // Big web screens only: display none below 1800 and in game, so it is
              // never hit-testable there. A chosen secondary box wins (above).
              <div className="hidden min-w-0 flex-1 pcw-1800:flex [.pc-ig_&]:hidden">
                <BoxPanel
                  box={nextBox}
                  contents={boxes[nextBox] ?? []}
                  follow
                  loading={isLoading}
                  dimmed={dimmed ?? undefined}
                  onHover={onHover}
                  onMove={onMove}
                />
              </div>
            )}
          </>
        )}
      </div>

      <Dock onMove={onMove} dimmed={dimmed ?? undefined} />

      {hover && !dragging && <HoverCard mon={hover.mon} rect={hover.rect} />}
      {themeBox != null && <ThemePicker box={themeBox} onClose={() => setThemeBox(null)} />}
    </div>
  )
}
