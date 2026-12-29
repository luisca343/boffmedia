"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import {
  Banner,
  Button,
  ConfirmDialog,
  Empty,
  Field,
  Icon,
  Input,
  LoadingState,
  PackListItem,
  SearchInput,
  StatusTag,
  toast,
} from "@boffmedia/ui"
import { cn } from "@/lib/utils"
import {
  ANATOMY_SLOT_ANCHORS,
  anatomyCalloutTarget,
} from "@boffmedia/tools-mhwilds/bestiary/anatomy-geometry"
import {
  mhwildsBestiaryAsset,
  mhwildsManifestAsset,
} from "@boffmedia/tools-mhwilds/bestiary/assets"
import type {
  MhWildsAnatomyOverride,
  MhWildsAnatomySlot,
  MhWildsBestiaryData,
  MhWildsMonsterVariant,
} from "@boffmedia/tools-mhwilds/types"
import {
  apiAuthedAutoDELETE,
  apiAuthedAutoGET,
  apiAuthedAutoPATCH,
} from "@/services/boffAPI"
import { AvAction, AvStateIcon } from "../_components/ui/av-kit"
import { AvFrame } from "../_components/ui/av-frame"
import { useTwoPane } from "../_components/hooks/useTwoPane"

type Point = { x: number; y: number }

type EditorMonster = {
  key: string
  id: string
  name: string
  variant: MhWildsMonsterVariant
  fixedId: number
  version?: string
}

/** Arrow keys on a marker: one step, or a stride with Shift. */
const NUDGE: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
}
const NUDGE_STEP = 0.5
const NUDGE_STRIDE = 5

/** The stored figure carries six decimals; one is all the board can show. */
const shown = (value: number) => Math.round(value * 10) / 10

const clampPercent = (value: number) => Math.max(0, Math.min(100, value))

const OVERRIDES_URL = "/tools/mhwilds/anatomy-overrides"
const ADMIN_OVERRIDES_URL = "/tools/mhwilds/admin/anatomy-overrides"

function localizeName(variant: MhWildsMonsterVariant, fallbackId: string): string {
  return variant.identity?.names?.es ?? variant.identity?.names?.en ?? fallbackId.toUpperCase()
}

function editorKey(fixedId: number, variantId: string): string {
  return `${fixedId}:${variantId}`
}

function visibleSlots(variant: MhWildsMonsterVariant): MhWildsAnatomySlot[] {
  return (
    variant.report?.anatomyLayout?.slots.filter(
      (slot) => slot.visible && slot.part?.name,
    ) ?? []
  )
}

function generatedPoints(variant: MhWildsMonsterVariant): Record<string, Point> {
  return Object.fromEntries(
    visibleSlots(variant).flatMap((slot) => {
      const callout = anatomyCalloutTarget(slot)
      const target = callout?.target ?? ANATOMY_SLOT_ANCHORS[slot.key]
      return target ? [[slot.key, target]] : []
    }),
  )
}

function pointsWithOverride(
  variant: MhWildsMonsterVariant,
  override: MhWildsAnatomyOverride | undefined,
): Record<string, Point> {
  const points = generatedPoints(variant)
  for (const callout of override?.callouts ?? []) {
    if (points[callout.slotKey]) points[callout.slotKey] = callout.target
  }
  return points
}

function samePoint(a: Point | undefined, b: Point | undefined): boolean {
  return Boolean(a && b && Math.abs(a.x - b.x) < 0.001 && Math.abs(a.y - b.y) < 0.001)
}

function samePoints(a: Record<string, Point>, b: Record<string, Point>): boolean {
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((key) => samePoint(a[key], b[key]))
}

async function loadLocalBestiary(): Promise<{
  data: MhWildsBestiaryData
  version?: string
}> {
  const manifestResponse = await fetch(mhwildsManifestAsset(), { cache: "no-store" })
  if (!manifestResponse.ok) throw new Error(`Manifest HTTP ${manifestResponse.status}`)
  const manifest = (await manifestResponse.json()) as { version?: string }
  const dataResponse = await fetch(
    mhwildsBestiaryAsset("bestiary-data.json", manifest.version),
    { cache: "no-store" },
  )
  if (!dataResponse.ok) throw new Error(`Bestiary HTTP ${dataResponse.status}`)
  return {
    data: (await dataResponse.json()) as MhWildsBestiaryData,
    version: manifest.version,
  }
}

function toEditorMonsters(
  data: MhWildsBestiaryData,
  version?: string,
): EditorMonster[] {
  return data.monsters
    .flatMap((monster) => monster.variants.flatMap((variant) => {
      // Small creatures have icons and identity data, but no Hunter's Manual
      // anatomy report. Use the game report itself instead of a hardcoded ID
      // list so future large monsters and DLC are included automatically.
      if (!variant.report?.anatomyLayout) return []
      const fixedId = variant.identity?.fixedId
      if (fixedId == null) return []
      return [{
        key: editorKey(fixedId, variant.id),
        id: monster.id,
        name: localizeName(variant, monster.id),
        variant,
        fixedId,
        ...(version ? { version } : {}),
      }]
    }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
}

function ManualCanvas({
  monster,
  points,
  activeSlot,
  draggingSlot,
  onSelect,
  onStartDrag,
  onNudge,
  boardRef,
  t,
}: {
  monster: EditorMonster
  points: Record<string, Point>
  activeSlot: string | null
  draggingSlot: string | null
  onSelect: (slotKey: string) => void
  onStartDrag: (event: React.PointerEvent, slotKey: string) => void
  onNudge: (slotKey: string, by: Point) => void
  boardRef: React.RefObject<HTMLDivElement | null>
  t: (key: string, values?: Record<string, string | number>) => string
}) {
  const slots = visibleSlots(monster.variant)
  const image = monster.variant.assets?.anatomy?.png

  return (
    <div
      ref={boardRef}
      className={cn(
        "relative isolate mx-auto aspect-square w-full max-w-[42rem] touch-none overflow-hidden border border-solid border-line",
        // The extracted page is ink on a transparent ground: it needs its paper.
        image ? "bg-[#eee2c5]" : "bg-panel",
      )}
    >
      {image ? (
        <img
          src={mhwildsBestiaryAsset(image, monster.version)}
          alt={t("manualAlt", { name: monster.name })}
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center p-8 text-center">
          <div>
            <Icon name="book" size={28} aria-hidden className="mx-auto mb-3 text-txt-dim" />
            <p className="m-0 font-body text-14 font-semibold text-txt">{t("manualMissing")}</p>
            <p className="m-0 mx-auto mt-1.5 max-w-[44ch] font-body text-13 leading-normal text-txt-muted">
              {t("manualMissingDetail")}
            </p>
          </div>
        </div>
      )}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-local-1 h-full w-full overflow-visible"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        {slots.map((slot) => {
          const point = points[slot.key]
          const anchor = anatomyCalloutTarget(slot)?.anchor ?? ANATOMY_SLOT_ANCHORS[slot.key]
          if (!point || !anchor) return null
          const active = activeSlot === slot.key
          return (
            <line
              key={slot.key}
              x1={anchor.x}
              y1={anchor.y}
              x2={point.x}
              y2={point.y}
              stroke={active ? "var(--accent)" : "var(--signal)"}
              strokeWidth={active ? 0.9 : 0.5}
              strokeLinecap="round"
            />
          )
        })}
      </svg>
      {slots.map((slot, index) => {
        const point = points[slot.key]
        if (!point) return null
        const active = activeSlot === slot.key
        const dragging = draggingSlot === slot.key
        return (
          <button
            key={slot.key}
            type="button"
            aria-label={t("moveMarker", { number: index + 1 })}
            aria-pressed={active}
            onClick={() => onSelect(slot.key)}
            onPointerDown={(event) => onStartDrag(event, slot.key)}
            onKeyDown={(event) => {
              const by = NUDGE[event.key]
              if (!by) return
              event.preventDefault()
              const step = event.shiftKey ? NUDGE_STRIDE : NUDGE_STEP
              onNudge(slot.key, { x: by.x * step, y: by.y * step })
            }}
            className={cn(
              "focus-ring absolute z-local-2 grid size-7 -translate-x-1/2 -translate-y-1/2 cursor-grab place-items-center border-2 border-solid font-body text-13 font-bold tabular-nums max-md:size-9",
              active || dragging ? "z-local-3 border-accent bg-accent text-accent-ink" : "border-txt bg-base text-txt hover:bg-panel-2",
              dragging && "cursor-grabbing",
            )}
            style={{ left: `${point.x}%`, top: `${point.y}%` }}
          >
            {index + 1}
          </button>
        )
      })}
    </div>
  )
}

export function MhwildsAnatomyAdmin() {
  const t = useTranslations("admin.mhwilds")
  const [monsters, setMonsters] = React.useState<EditorMonster[]>([])
  const [overrides, setOverrides] = React.useState<MhWildsAnatomyOverride[]>([])
  const [selectedKey, setSelectedKey] = React.useState("")
  const [activeSlot, setActiveSlot] = React.useState<string | null>(null)
  const [points, setPoints] = React.useState<Record<string, Point>>({})
  const [initialPoints, setInitialPoints] = React.useState<Record<string, Point>>({})
  const [query, setQuery] = React.useState("")
  const [draggingSlot, setDraggingSlot] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const twoPane = useTwoPane()
  /** With room for one pane only: the list, or the monster opened from it. */
  const [detailOpen, setDetailOpen] = React.useState(false)
  const [confirmReset, setConfirmReset] = React.useState(false)
  const boardRef = React.useRef<HTMLDivElement>(null)

  const selected = monsters.find((monster) => monster.key === selectedKey)
  const selectedOverride = selected
    ? overrides.find((item) => item.fixedId === selected.fixedId && item.variantId === selected.variant.id)
    : undefined
  const filteredMonsters = monsters.filter((monster) => monster.name.toLowerCase().includes(query.trim().toLowerCase()))
  const slots = selected ? visibleSlots(selected.variant) : []
  const dirty = !samePoints(points, initialPoints)

  const selectMonster = React.useCallback((monster: EditorMonster | undefined, overrideList = overrides) => {
    if (!monster) return
    const next = pointsWithOverride(
      monster.variant,
      overrideList.find((item) => item.fixedId === monster.fixedId && item.variantId === monster.variant.id),
    )
    setSelectedKey(monster.key)
    setPoints(next)
    setInitialPoints(next)
    setActiveSlot(Object.keys(next)[0] ?? null)
  }, [overrides])

  React.useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const [local, overrideResponse] = await Promise.all([
          loadLocalBestiary(),
          apiAuthedAutoGET<MhWildsAnatomyOverride[]>(OVERRIDES_URL),
        ])
        if (cancelled) return
        const nextMonsters = toEditorMonsters(local.data, local.version)
        setMonsters(nextMonsters)
        const nextOverrides = overrideResponse.success && Array.isArray(overrideResponse.data) ? overrideResponse.data : []
        setOverrides(nextOverrides)
        selectMonster(nextMonsters[0], nextOverrides)
        if (!overrideResponse.success) setError(t("loadOverridesError"))
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : t("loadError"))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [t])

  React.useEffect(() => {
    if (!draggingSlot) return
    const move = (event: PointerEvent) => {
      const board = boardRef.current
      if (!board) return
      const rect = board.getBoundingClientRect()
      const x = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100))
      const y = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100))
      setPoints((current) => ({ ...current, [draggingSlot]: { x, y } }))
    }
    const stop = () => setDraggingSlot(null)
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", stop)
    return () => {
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", stop)
    }
  }, [draggingSlot])

  const startDrag = (event: React.PointerEvent, slotKey: string) => {
    event.preventDefault()
    setActiveSlot(slotKey)
    setDraggingSlot(slotKey)
  }

  const save = async () => {
    if (!selected) return
    setSaving(true)
    setError(null)
    const response = await apiAuthedAutoPATCH<MhWildsAnatomyOverride>(
      `${ADMIN_OVERRIDES_URL}/${selected.fixedId}/${encodeURIComponent(selected.variant.id)}`,
      {
        fixedId: selected.fixedId,
        variantId: selected.variant.id,
        callouts: slots.flatMap((slot) => points[slot.key] ? [{ slotKey: slot.key, target: points[slot.key] }] : []),
      },
    )
    if (response.success && response.data) {
      setOverrides((current) => [
        ...current.filter((item) => !(item.fixedId === selected.fixedId && item.variantId === selected.variant.id)),
        response.data!,
      ])
      setInitialPoints(points)
      toast.success(t("saved"))
    } else {
      setError(t("saveError"))
    }
    setSaving(false)
  }

  const reset = async () => {
    if (!selected) return
    setSaving(true)
    setError(null)
    const response = await apiAuthedAutoDELETE<{ deleted: boolean }>(
      `${ADMIN_OVERRIDES_URL}/${selected.fixedId}/${encodeURIComponent(selected.variant.id)}`,
    )
    if (response.success) {
      const generated = generatedPoints(selected.variant)
      setOverrides((current) => current.filter((item) => !(item.fixedId === selected.fixedId && item.variantId === selected.variant.id)))
      setPoints(generated)
      setInitialPoints(generated)
      toast.success(t("reset"))
    } else {
      setError(t("resetError"))
    }
    setSaving(false)
    setConfirmReset(false)
  }

  const updateSelectedCoordinate = (axis: "x" | "y", value: string) => {
    if (!activeSlot) return
    const parsed = Number(value)
    if (!Number.isFinite(parsed)) return
    setPoints((current) => ({
      ...current,
      [activeSlot]: { ...current[activeSlot], [axis]: Math.max(0, Math.min(100, parsed)) },
    }))
  }

  const nudge = (slotKey: string, by: Point) => {
    setActiveSlot(slotKey)
    setPoints((current) => {
      const point = current[slotKey]
      if (!point) return current
      return { ...current, [slotKey]: { x: clampPercent(point.x + by.x), y: clampPercent(point.y + by.y) } }
    })
  }

  const correctionOf = (monster: EditorMonster) =>
    overrides.some((item) => item.fixedId === monster.fixedId && item.variantId === monster.variant.id)
  const corrected = monsters.filter(correctionOf).length
  const moved = slots.filter((slot) => points[slot.key] && !samePoint(points[slot.key], initialPoints[slot.key])).length
  const showList = twoPane || !detailOpen || !selected
  const showDetail = twoPane || !showList

  // The monster's own header: beside the list when both fit, or in place of
  // the section's when the monster has the screen to itself.
  const detailMeta = selected && (
    <>
      {moved > 0 ? (
        <StatusTag tone="warn" icon="edit">
          {t("movedCount", { count: moved })}
        </StatusTag>
      ) : (
        <span>{selectedOverride ? t("corrected") : t("generated")}</span>
      )}
      <span>{t("dragHint")}</span>
    </>
  )
  const detailActions = selected && (
    // AvFrame keeps its actions on one line; two long labels need to wrap on a phone.
    <div className="flex max-w-[calc(100vw_-_2rem)] flex-wrap items-center gap-2">
      <Button icon="undo" className="max-md:px-4" onClick={() => setConfirmReset(true)} disabled={saving || !selectedOverride}>
        {t("restore")}
      </Button>
      <Button variant="pri" icon="check" className="max-md:px-4" onClick={save} loading={saving} disabled={saving || !dirty}>
        {t("save")}
      </Button>
    </div>
  )

  return (
    <AvFrame
      flush
      title={showList ? t("title") : selected?.name}
      back={showList ? undefined : { label: t("title"), onClick: () => setDetailOpen(false) }}
      meta={
        showList
          ? !loading && (
              <>
                <span>{t("count", { count: monsters.length })}</span>
                <span>{t("correctedCount", { count: corrected })}</span>
              </>
            )
          : detailMeta
      }
      actions={showList ? undefined : detailActions}
    >
      {loading ? (
        <LoadingState size="panel" title={t("loading")} className="flex-1" />
      ) : (
        <>
          {showList && (
            <section
              aria-label={t("largeMonsters")}
              className={cn(
                "flex min-h-0 flex-col",
                twoPane ? "w-[16.25rem] shrink-0 border-r border-solid border-line" : "min-w-0 flex-1",
              )}
            >
              <div className="shrink-0 border-b border-solid border-line px-4 py-3.5">
                <SearchInput value={query} onChange={setQuery} placeholder={t("search")} />
              </div>
              {error && !showDetail && <ErrorBanner title={t("errorTitle")} error={error} className="m-4" />}
              <div className="bm-scroll min-h-0 flex-1 overflow-y-auto">
                {monsters.length > 0 && filteredMonsters.length === 0 && (
                  <Empty size="panel" icon="search" title={t("noMatch")} />
                )}
                {filteredMonsters.map((monster) => {
                  const icon = monster.variant.assets?.icon?.png
                  return (
                    <PackListItem
                      key={monster.key}
                      selected={twoPane && monster.key === selectedKey}
                      onClick={() => {
                        if (monster.key !== selectedKey) selectMonster(monster)
                        setDetailOpen(true)
                      }}
                      media={
                        icon ? (
                          <img src={mhwildsBestiaryAsset(icon, monster.version)} alt="" className="size-full object-contain" />
                        ) : (
                          <Icon name="skull" size={18} aria-hidden />
                        )
                      }
                      name={monster.name}
                      meta={t("partsOf", { count: visibleSlots(monster.variant).length, id: `${monster.id} ${monster.variant.id}` })}
                      trailing={
                        <>
                          {!monster.variant.assets?.anatomy?.png && (
                            <AvStateIcon icon="image" tone="warn" label={t("manualPending")} />
                          )}
                          {correctionOf(monster) ? (
                            <AvStateIcon icon="badgeCheck" tone="ok" label={t("corrected")} />
                          ) : (
                            <AvStateIcon icon="wand" label={t("generated")} />
                          )}
                        </>
                      }
                    />
                  )
                })}
              </div>
            </section>
          )}

          {showDetail && (
            <section
              aria-label={selected?.name ?? t("chooseMonster")}
              className="flex min-h-0 min-w-0 flex-1 flex-col"
            >
              {error && <ErrorBanner title={t("errorTitle")} error={error} className="mx-7 mt-4 max-md:mx-4" />}
              {selected ? (
                <>
                  {twoPane && (
                    <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-solid border-line px-7 py-4">
                      <div className="min-w-0">
                        <h3 className="m-0 font-display text-22 font-bold normal-case not-italic leading-tight text-txt">
                          {selected.name}
                        </h3>
                        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-body text-13 leading-snug text-txt-muted">
                          {detailMeta}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-2">{detailActions}</div>
                    </header>
                  )}
                  <div className="flex min-h-0 flex-1 max-lg:bm-scroll max-lg:flex-col max-lg:overflow-y-auto">
                    <div className="min-w-0 flex-1 px-7 py-5 max-md:px-4 max-lg:flex-none lg:bm-scroll lg:overflow-y-auto">
                      <ManualCanvas
                        monster={selected}
                        points={points}
                        activeSlot={activeSlot}
                        draggingSlot={draggingSlot}
                        onSelect={setActiveSlot}
                        onStartDrag={startDrag}
                        onNudge={nudge}
                        boardRef={boardRef}
                        t={t}
                      />
                    </div>
                    <div className="shrink-0 border-solid border-line max-lg:border-t lg:bm-scroll lg:w-[16.875rem] lg:overflow-y-auto lg:border-l">
                      <ol
                        aria-label={t("markers")}
                        className="m-0 list-none p-0"
                      >
                        {slots.map((slot, index) => (
                          <MarkerRow
                            key={slot.key}
                            number={index + 1}
                            name={slot.part?.name?.es ?? slot.part?.name?.en ?? t("unknownPart")}
                            slotKey={slot.key}
                            point={points[slot.key]}
                            before={initialPoints[slot.key]}
                            active={activeSlot === slot.key}
                            onSelect={() => setActiveSlot(slot.key)}
                            onUndo={() => setPoints((current) => ({ ...current, [slot.key]: initialPoints[slot.key] }))}
                            onCoordinate={updateSelectedCoordinate}
                            t={t}
                          />
                        ))}
                      </ol>
                      <p className="m-0 px-4 py-3 font-body text-13 leading-snug text-txt-dim">
                        {t("fixedId", { id: String(selected.fixedId) })}
                      </p>
                    </div>
                  </div>
                </>
              ) : (
                !error && <Empty size="panel" icon="crosshair" title={t("chooseMonster")} />
              )}
            </section>
          )}
        </>
      )}

      <ConfirmDialog
        open={confirmReset}
        title={t("restoreTitle", { name: selected?.name ?? "" })}
        body={t("restoreLead")}
        confirmLabel={t("restore")}
        tone="bad"
        busy={saving}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => void reset()}
      />
    </AvFrame>
  )
}

function ErrorBanner({ title, error, className }: { title: string; error: string; className?: string }) {
  return (
    <Banner tone="bad" title={title} className={cn("shrink-0", className)}>
      {error}
    </Banner>
  )
}

/** One part: where its marker is, where it was, and its exact figures when chosen. */
function MarkerRow({
  number,
  name,
  slotKey,
  point,
  before,
  active,
  onSelect,
  onUndo,
  onCoordinate,
  t,
}: {
  number: number
  name: string
  slotKey: string
  point: Point | undefined
  before: Point | undefined
  active: boolean
  onSelect: () => void
  onUndo: () => void
  onCoordinate: (axis: "x" | "y", value: string) => void
  t: (key: string, values?: Record<string, string | number>) => string
}) {
  const moved = Boolean(point && before && !samePoint(point, before))
  const place = (p: Point) => `${p.x.toFixed(1)}, ${p.y.toFixed(1)}`
  return (
    <li
      className={cn(
        "relative border-b border-solid border-line",
        active ? "bg-panel-2 shadow-[inset_3px_0_0_var(--accent)]" : "hover:bg-panel",
      )}
    >
      <button
        type="button"
        aria-pressed={active}
        onClick={onSelect}
        className={cn("focus-inset flex w-full items-center gap-4 px-4 py-2.5 text-left", moved && "pr-14")}
      >
        <span className={cn("w-4 shrink-0 text-center font-body text-14 font-bold tabular-nums", active ? "text-accent-fg" : "text-txt-muted")}>
          {number}
        </span>
        <span className="min-w-0 flex-1 font-body">
          <span className="block truncate text-14 font-semibold leading-snug text-txt">{name}</span>
          <span className="block text-13 leading-snug tabular-nums text-txt-muted">
            {point ? place(point) : "—"}
            {moved && before && `, ${t("before", { place: place(before) })}`}
          </span>
        </span>
      </button>
      {moved && (
        <span className="absolute right-2 top-2.5 max-md:top-1.5">
          <AvAction name="undo" aria-label={t("undoMarker", { name })} onClick={onUndo} />
        </span>
      )}
      {active && point && (
        <div className="pb-3.5 pl-12 pr-4 pt-1">
          <div className="grid grid-cols-2 gap-2">
            <Field label="X">
              <Input size="sm" type="number" min={0} max={100} step={0.1} value={shown(point.x)} onChange={(event) => onCoordinate("x", event.target.value)} />
            </Field>
            <Field label="Y">
              <Input size="sm" type="number" min={0} max={100} step={0.1} value={shown(point.y)} onChange={(event) => onCoordinate("y", event.target.value)} />
            </Field>
          </div>
          <p className="m-0 mt-2 font-body text-13 leading-snug text-txt-dim">{t("slot", { key: slotKey })}</p>
        </div>
      )}
    </li>
  )
}
