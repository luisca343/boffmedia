"use client"

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { signIn } from "next-auth/react"
import { useTranslations } from "next-intl"
import { userMessageFrom } from "@/services/boffAPI"
import { ASSET, staticAsset } from '@/lib/assets'
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import PlayOnMountAudio from "@/components/shared/PlayOnMountAudio"
import { useBoffSession } from "@/services/useBoffSession"
import { usePokemonStore } from "@/stores/pokemonStore"
import { BattleTeamsPanel } from "./_components/BattleTeamsPanel"
import { BootScreen } from "./_components/BootScreen"
import { BoxOverview } from "./_components/BoxOverview"
import { CollectionView } from "./_components/CollectionView"
import { CommandPalette } from "./_components/CommandPalette"
import { CompareView } from "./_components/CompareView"
import { CompareTray } from "./_components/CompareTray"
import { ErrorOverlay } from "./_components/ErrorOverlay"
import { FilterPanel } from "./_components/FilterPanel"
import { HelpModal } from "./_components/HelpModal"
import { Inspector } from "./_components/Inspector"
import { LivingDex } from "./_components/LivingDex"
import { PCBoard } from "./_components/PCBoard"
import { ShareBox } from "./_components/ShareBox"
import { ShareViewer } from "./_components/ShareViewer"
import { Sidebar } from "./_components/Sidebar"
import { StateScreen } from "./_components/StateScreen"
import { Topbar } from "./_components/Topbar"
import { Modal, ToastHost, toast } from "./_components/ui"
import { useBoxGrid, useCanMove, useMarks, useMons } from "./_hooks/queries"
import { DragProvider } from "./_hooks/useDrag"
import { planBulkMove, useMoveQueue } from "./_hooks/useMoveQueue"
import { usePcMove } from "./_hooks/usePcMove"
import { usePcNames } from "./_hooks/usePcNames"
import { usePcSection } from "./_hooks/usePcSection"
import { locId, usePcUi } from "./_stores/pcUiStore"
import type { Mon, SlotLoc } from "./_types/pc.types"
import { hasAnyFilter, matches } from "./_utils/filters"

type OverlayKind = "filters" | "palette" | "help" | "overview" | "share" | "viewer" | "teams"

/**
 * The PC is a sidebar, a stage and an inspector. This page owns what crosses them: which
 * overlay is open, the global keyboard map, the drag layer's callbacks and the gating
 * (signed out, then a fatal read error, then the boot, then the board).
 */
export default function PCPage() {
  // `usePcSection` reads the search params, which needs a Suspense boundary above it.
  return (
    <Suspense fallback={null}>
      <PcShell />
    </Suspense>
  )
}

function PcShell() {
  const t = useTranslations("pc")
  const { section } = usePcSection()
  const { status } = useBoffSession()
  const uuid = useRotomUuid()
  const [overlay, setOverlay] = useState<OverlayKind | null>(null)
  const [shareBox, setShareBox] = useState(0)
  const searchRef = useRef<HTMLInputElement>(null)

  const { mons, error, storageStatus, refetch } = useMons()
  const boxes = useBoxGrid(mons)
  const canMove = useCanMove()
  const { move, undo } = usePcMove()
  const { run, isRunning } = useMoveQueue()
  const { data: marksData } = useMarks()
  const speciesByDex = usePokemonStore((s) => s.pokemonByDex)

  const activeBox = usePcUi((s) => s.activeBox)
  const names = usePcNames()
  const sound = usePcUi((s) => s.sound)
  const filters = usePcUi((s) => s.filters)
  const search = usePcUi((s) => s.search)
  const toggleDual = usePcUi((s) => s.toggleDual)

  const openShare = useCallback((box: number) => {
    setShareBox(box)
    setOverlay("share")
  }, [])

  // Filters dim what does not match instead of swapping the stage for a results grid.
  const dimmed = useMemo(() => {
    if (!hasAnyFilter(filters, search)) return null
    const ctx = { speciesByDex, marks: marksData ?? {} }
    const ids = new Set<string>()
    for (const m of mons) if (!matches(m, filters, search, ctx)) ids.add(locId(m.loc))
    return ids
  }, [filters, search, mons, speciesByDex, marksData, names.ready])

  // The drag layer addresses slots by position; resolving one back to a Pokémon is the
  // one thing it cannot do for itself.
  const monAt = useCallback(
    (loc: SlotLoc): Mon | null => {
      if (loc.kind === "party") {
        return mons.find((m) => m.loc.kind === "party" && m.loc.index === loc.index) ?? null
      }
      return boxes[loc.box ?? 0]?.[loc.index] ?? null
    },
    [boxes, mons],
  )

  // Dropping a whole selection into a box is N real `/pc/move` calls — there is no
  // batch endpoint — so the queue issues them in order and reports what actually landed.
  const onDropMany = useCallback(
    async (items: Mon[], box: number) => {
      if (isRunning) return
      const { moves, placed, overflow } = planBulkMove(items, box, boxes[box] ?? [])
      if (moves.length === 0) {
        toast(overflow > 0 ? t("toast.boxFull") : t("toast.alreadyInBox"), "info")
        return
      }
      if (await run(moves, t("boot.loading"))) {
        toast(
          overflow > 0 ? t("toast.movedOverflow", { count: placed, overflow }) : t("toast.moved", { count: placed }),
          overflow > 0 ? "info" : "success",
        )
      }
    },
    [boxes, run, isRunning, t],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const tag = target?.tagName?.toLowerCase() ?? ""
      const typing = tag === "input" || tag === "textarea" || tag === "select"
      const ui = usePcUi.getState()

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setOverlay((o) => (o === "palette" ? null : "palette"))
        return
      }

      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === "z") {
        if (typing || overlay) return
        e.preventDefault()
        void undo()
        return
      }

      // Every overlay sits on the shared scrim, which closes itself on Escape. So this
      // handler only has to unwind the three states that are *not* overlays.
      if (e.key === "Escape" && !overlay) {
        if (ui.hand) ui.setHand(null)
        else if (ui.selected.size > 0) ui.clearSelection()
        else if (ui.detail) ui.setDetail(null)
        return
      }
      if (typing || overlay) return

      // A focused button already acts on Enter, so only a bare Enter picks the open detail.
      if (e.key === "Enter" && tag !== "button" && tag !== "a") {
        if (section === "cajas" && ui.detail && ui.selected.size === 0 && !ui.hand && !ui.queue) {
          e.preventDefault()
          ui.setHand(ui.detail)
        }
        return
      }

      switch (e.key.toLowerCase()) {
        case "/":
          e.preventDefault()
          searchRef.current?.focus()
          break
        case "f":
          e.preventDefault()
          setOverlay("filters")
          break
        case "d":
          toggleDual()
          break
        case "g":
          setOverlay("overview")
          break
        case "?":
          setOverlay("help")
          break
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [overlay, toggleDual, undo, section])

  const signedOut = status === "unauthenticated" || (status === "authenticated" && !uuid)
  if (signedOut) {
    return (
      <StateScreen
        icon="users"
        title={t("signedOut.title")}
        body={t("signedOut.body")}
        action={{ label: t("signedOut.action"), onClick: () => void signIn("boffmedia"), icon: "arrowR" }}
      />
    )
  }

  // With data on screen a failed refresh is the offline banner's business, not a wall.
  if (error && mons.length === 0) {
    return (
      <ErrorOverlay
        message={userMessageFrom(error, t("error.retry"))}
        status={storageStatus}
        onRetry={refetch}
      />
    )
  }

  const closeOverlay = () => setOverlay(null)

  return (
    <DragProvider monAt={monAt} onDropSingle={move} onDropMany={onDropMany} validate={canMove}>
      {/* The directory is `apps/PC`, capitalised. The legacy page asked for `apps/pc`
          and had been silently 404ing on any case-sensitive filesystem. */}
      {sound && <PlayOnMountAudio src={staticAsset(ASSET.smartrotom.audio, 'apps/PC/TURN_ON.wav')} volume={0.4} />}

      <div className="flex min-h-0 flex-1 pcq-699:flex-col-reverse">
        <Sidebar
          dimmed={dimmed}
          onOpenCommands={() => setOverlay("palette")}
          onOpenHelp={() => setOverlay("help")}
        />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <Topbar searchRef={searchRef} onOpenFilters={() => setOverlay("filters")} />
          <div className="relative flex min-h-0 flex-1">
            {section === "cajas" && (
              <PCBoard
                dimmed={dimmed}
                onMove={move}
                onUndo={undo}
                onOpenOverview={() => setOverlay("overview")}
                onShareBox={openShare}
              />
            )}
            {section === "coleccion" && <CollectionView />}
            {section === "comparar" && <CompareView />}
            {section === "dex" && <LivingDex />}
            {section !== "comparar" && section !== "dex" && <Inspector />}
          </div>
        </div>
      </div>

      {overlay === "filters" && <FilterPanel onClose={closeOverlay} />}
      {overlay === "overview" && <BoxOverview onClose={closeOverlay} />}
      {overlay === "help" && <HelpModal onClose={closeOverlay} />}
      {overlay === "share" && <ShareBox box={shareBox} onClose={closeOverlay} onOpenCode={() => setOverlay("viewer")} />}
      {overlay === "viewer" && <ShareViewer onClose={closeOverlay} />}
      {overlay === "teams" && (
        <Modal onClose={closeOverlay} title={t("teams.title")} icon="sword" width={520}>
          <div className="h-[30rem] max-h-[70vh]">
            <BattleTeamsPanel />
          </div>
        </Modal>
      )}
      {overlay === "palette" && (
        <CommandPalette
          onClose={closeOverlay}
          onOpenFilters={() => setOverlay("filters")}
          onOpenOverview={() => setOverlay("overview")}
          onOpenShare={() => openShare(activeBox)}
          onOpenViewer={() => setOverlay("viewer")}
          onOpenTeams={() => setOverlay("teams")}
          onOpenHelp={() => setOverlay("help")}
          onUndo={() => void undo()}
        />
      )}

      <CompareTray />

      <BootScreen />
      <ToastHost />
    </DragProvider>
  )
}
