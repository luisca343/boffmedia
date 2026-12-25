"use client"

import React from "react"
import { useToolT, useLocale, MEWGENICS_NS } from "../i18n"
import { cn } from "@boffmedia/ui"
import { MewBar } from "../MewBar"
import { MewButton } from "../mew-kit"
import { MewHeading, MewMini } from "../paper"
import { saveFile } from "@boffmedia/tool-kit"
import { MewPartArt, loadCatPartsFrames, mewStoryCatAppearance } from "../cat"
import { mewTextureSrc } from "../mew-art"
import { useMewNav } from "../nav"
import { cxBuildHash, MEW_HOME, type MewArea } from "../codex/codex-config"
import { useMewData, select } from "../mew-store"
import {
  EQUIP_SLOTS,
  GENETIC_PALETTES,
  INITIAL_STATE,
  PART_CLIPS,
  PART_SLOTS,
  deserializeState,
  randomParts,
  serializeState,
  slotFrame,
  withSlot,
  type BuilderState,
  type DrawerTarget,
  type EquipSlot,
  type PartSlot,
} from "./builder-state"
import { BuilderStage } from "./BuilderStage"
import { BuilderPicker, CoatSwatches, SlotRow, equipKey } from "./BuilderPicker"
import { equippedItem, useEquipItems, useStoryCats } from "./useBuilderItems"

// ---- store -----------------------------------------------------------------

interface Store {
  present: BuilderState
  past: BuilderState[]
  /** The story cat currently loaded, cleared by any hand edit. */
  preset: string | null
}

type Action =
  | { type: "patch"; fn: (s: BuilderState) => BuilderState; preset?: string | null }
  | { type: "hydrate"; next: BuilderState }
  | { type: "undo" }
  | { type: "reset" }

const HISTORY_CAP = 40

// A reducer rather than setState callbacks because undo needs the previous
// state and the previous state only — pushing history from inside a setState
// updater double-pushes under StrictMode, which made one undo click undo
// nothing.
function reduce(store: Store, action: Action): Store {
  switch (action.type) {
    case "patch": {
      const next = action.fn(store.present)
      if (next === store.present) return store
      return {
        present: next,
        past: [...store.past, store.present].slice(-HISTORY_CAP),
        preset: action.preset === undefined ? null : action.preset,
      }
    }
    case "hydrate":
      return { present: action.next, past: [], preset: null }
    case "undo": {
      const prev = store.past[store.past.length - 1]
      if (!prev) return store
      return { present: prev, past: store.past.slice(0, -1), preset: null }
    }
    case "reset":
      if (store.present === INITIAL_STATE) return store
      return {
        present: INITIAL_STATE,
        past: [...store.past, store.present].slice(-HISTORY_CAP),
        preset: null,
      }
    default:
      return store
  }
}

// ---- component -------------------------------------------------------------

/**
 * The cat sheet: the cat on its stage with its coat, the parts it is made of,
 * and what it wears. Choosing a slot swaps the parts list for its picker, so
 * the cat never leaves the screen.
 */
export function MewCatBuilder() {
  const t = useToolT(MEWGENICS_NS)
  const locale = useLocale()
  const nav = useMewNav()
  const { ready } = useMewData(locale as "es" | "en")
  const canvasRef = React.useRef<HTMLCanvasElement>(null)

  const [store, dispatch] = React.useReducer(reduce, {
    present: INITIAL_STATE,
    past: [],
    preset: null,
  })
  const state = store.present

  const [drawer, setDrawer] = React.useState<DrawerTarget | null>(null)
  const [isExporting, setIsExporting] = React.useState(false)
  const [copied, setCopied] = React.useState(false)
  const [framesByClip, setFramesByClip] = React.useState<Record<string, number[]>>({})

  const equipItems = useEquipItems(ready)
  const storyCats = useStoryCats(ready)

  // Load the address on mount. It is the whole build — this tool has no other
  // persistence — and it arrives from `MewNav`: the real hash on the web, the
  // in-memory address in the launcher, which is what makes a codex→builder
  // hand-off carry the cat across in a host with no URL.
  //
  // Once, and from the first address that is not empty: the web only learns its
  // hash after mounting, and re-hydrating on every later change would fight the
  // mirror below, which writes that same address on every edit.
  const loaded = React.useRef(false)
  React.useEffect(() => {
    if (loaded.current || !nav.hash) return
    loaded.current = true
    const decoded = deserializeState(nav.hash)
    if (decoded) dispatch({ type: "hydrate", next: decoded })
  }, [nav.hash])

  // Mirror the state into the address. Not done inside the reducer: the reducer
  // must stay pure, and this also covers undo and reset for free.
  //
  // `replace`, not `push`: the old code assigned `window.location.hash`, which
  // leaves a history entry PER EDIT — thirty tweaks to a cat meant thirty
  // presses of the browser's back button to leave the page. Each edit now
  // overwrites the address instead, which is what the tool always meant.
  const hydrated = React.useRef(false)
  React.useEffect(() => {
    if (!hydrated.current) {
      hydrated.current = true
      return
    }
    loaded.current = true
    nav.replace(serializeState(state))
  }, [state])

  // The frames the exporter actually shipped, so randomize cannot land on a gap.
  React.useEffect(() => {
    let alive = true
    loadCatPartsFrames()
      .then((index) => {
        if (alive) setFramesByClip(index.clips)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  const handlePartChange = React.useCallback((slot: PartSlot, frame: number) => {
    dispatch({ type: "patch", fn: (s) => ({ ...s, parts: withSlot(s.parts, slot, frame) }) })
  }, [])

  const handlePaletteChange = React.useCallback((palette: number) => {
    dispatch({ type: "patch", fn: (s) => ({ ...s, palette }) })
  }, [])

  const handlePoseChange = React.useCallback((poseType: "eyes" | "mouth", value: string) => {
    dispatch({
      type: "patch",
      fn: (s) => ({
        ...s,
        pose: { ...s.pose, [poseType]: value as "open" | "closed" | "normal" | "smile" },
      }),
    })
  }, [])

  const handleEquip = React.useCallback((slot: EquipSlot, frame: number | null) => {
    dispatch({
      type: "patch",
      fn: (s) => {
        const equipment = { ...s.equipment }
        if (frame == null) delete equipment[slot]
        else equipment[slot] = frame
        return { ...s, equipment }
      },
    })
  }, [])

  const handleRandomize = React.useCallback(() => {
    dispatch({
      type: "patch",
      fn: (s) => ({
        ...s,
        parts: randomParts(framesByClip),
        // Only the genetic rows: the story/special palettes past 49 are not
        // colours a cat can actually roll.
        palette: Math.floor(Math.random() * GENETIC_PALETTES),
      }),
    })
  }, [framesByClip])

  const handleLoadPreset = React.useCallback((presetId: string) => {
    const storyCat = select.get("story_cats", presetId)
    if (!storyCat) return
    // Shared with the story-cat fiche (cat/story-cat.ts) so a preset always
    // composites to exactly what the codex entry renders.
    const { parts, palette } = mewStoryCatAppearance(storyCat as Record<string, unknown>)
    dispatch({ type: "patch", fn: (s) => ({ ...s, parts, palette }), preset: presetId })
  }, [])

  // `saveFile`, not an `<a download>`. That element does nothing at all inside
  // the launcher's webview — no dialog, no file, no error — so "export PNG"
  // was a button that quietly did nothing on the desktop. The host hands the
  // blob to a real save dialog here and to the same anchor on the web.
  const handleExport = React.useCallback(() => {
    if (!canvasRef.current) return
    setIsExporting(true)
    canvasRef.current.toBlob((blob) => {
      if (!blob) return setIsExporting(false)
      void saveFile({
        suggestedName: `mewgenics-${Date.now()}.png`,
        data: blob,
        mimeType: "image/png",
        filters: [{ name: "PNG", extensions: ["png"] }],
      })
        .catch(() => {})
        .finally(() => setIsExporting(false))
    })
  }, [])

  const handleCopyLink = React.useCallback(async () => {
    // The hash IS the build, so the address already holds a shareable link — it
    // just never said so. Built against the public site rather than
    // `window.location`, which in the launcher is the shell's own index.html:
    // the link has to open for the person it is pasted to.
    const url = nav.shareUrl("builder", serializeState(state))
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      // `window.prompt` is answered with nothing at all by the desktop webview,
      // so a failure says so rather than pretending to offer the url.
      window.prompt(t("builder.copyLink"), url)
    }
  }, [state, t, nav])

  const presetName = React.useMemo(() => {
    if (!store.preset) return null
    const rec = storyCats.find((c) => c.id === store.preset)
    return rec ? String(rec.name || rec.id) : store.preset
  }, [store.preset, storyCats])

  const grainUrl = React.useMemo(() => mewTextureSrc("largegrain"), [ready])

  const toggle = (target: DrawerTarget) => setDrawer((prev) => (sameTarget(prev, target) ? null : target))
  const pickArea = (area: MewArea) => {
    if (area === "cats") return
    nav.go("codex", cxBuildHash({ cat: area === "classes" ? "classes" : area === "run" ? "events" : MEW_HOME }))
  }
  const partArt = (slot: PartSlot) => (
    <span className="mp-mini"><MewPartArt clip={PART_CLIPS[slot].clipName} frame={slotFrame(state.parts, slot)} /></span>
  )

  return (
    <div className="mew-skin mp" style={grainUrl ? ({ "--mwp-grain": `url("${grainUrl}")` } as React.CSSProperties) : undefined}>
      <div className="mp-frame">
        <MewBar area="cats" onPick={pickArea} ready={ready} />
        <div className="mp-work">
          <div className="mp-main">
            <div className="mp-spread">
              <MewHeading title={t("builder.title")} />
              <div className="mp-row">
                <MewButton size="sm" icon="undo" disabled={store.past.length === 0} onClick={() => dispatch({ type: "undo" })}>{t("builder.undo")}</MewButton>
                <MewButton size="sm" icon="refresh" onClick={() => dispatch({ type: "reset" })}>{t("actions.reset")}</MewButton>
                <MewButton size="sm" icon={copied ? "check" : "link"} onClick={handleCopyLink}>{copied ? t("builder.copied") : t("builder.copyLink")}</MewButton>
                <MewButton size="sm" icon="download" disabled={isExporting} onClick={handleExport}>{isExporting ? t("builder.exporting") : t("builder.export")}</MewButton>
                <MewButton variant="mustard" size="sm" icon="sparkles" disabled={!Object.keys(framesByClip).length} onClick={handleRandomize}>{t("builder.randomize")}</MewButton>
              </div>
            </div>

            <div className="mp-sheet">
              <div className="mp-sec">
                <BuilderStage state={state} canvasRef={canvasRef} onPoseChange={handlePoseChange} busy={!ready} />
                <div className="mp-sec">
                  <div className="mp-spread">
                    <span className="mp-cap">{t("builder.palette")} · #{state.palette}</span>
                    <button type="button" className="mp-lnk" onClick={() => toggle({ kind: "palette" })}>{t("builder.paletteMore")}</button>
                  </div>
                  <CoatSwatches to={GENETIC_PALETTES} selected={state.palette} onPick={handlePaletteChange} />
                </div>
              </div>

              <div className="mp-sec">
                {drawer ? (
                  <BuilderPicker
                    target={drawer}
                    state={state}
                    equipItems={equipItems}
                    storyCats={storyCats}
                    selectedPreset={store.preset}
                    onClose={() => setDrawer(null)}
                    onPartChange={handlePartChange}
                    onEquip={handleEquip}
                    onPaletteChange={handlePaletteChange}
                    onLoadPreset={handleLoadPreset}
                  />
                ) : (
                  <>
                    <MewHeading level={3} title={t("builder.partsTitle")} />
                    <div className="mp-slots">
                      {PART_SLOTS.map((slot) => (
                        <SlotRow key={slot} art={partArt(slot)} label={t(`builder.parts.${slot}`)} value={`#${slotFrame(state.parts, slot)}`} active={false} onClick={() => toggle({ kind: "part", slot })} />
                      ))}
                    </div>
                  </>
                )}
              </div>

              <div className={cn("mp-sec mp-c3 mp-box")}>
                <MewHeading level={3} title={t("builder.equipment")} />
                <div className="mp-slots">
                  {EQUIP_SLOTS.map((slot) => {
                    const item = equippedItem(equipItems, slot, state.equipment[slot])
                    return (
                      <SlotRow
                        key={slot}
                        art={item ? <MewMini cat="items" rec={item} /> : <span className="mp-mini" />}
                        label={t(equipKey(slot))}
                        text={item ? String(item.name || item.id) : t("builder.none")}
                        active={sameTarget(drawer, { kind: "equip", slot })}
                        onClick={() => toggle({ kind: "equip", slot })}
                      />
                    )
                  })}
                </div>
                <MewHeading level={3} title={t("builder.presets")} />
                <p className="mp-txt">{presetName ?? t("builder.presetCustom")}</p>
                <MewButton size="sm" selected={drawer?.kind === "presets"} onClick={() => toggle({ kind: "presets" })}>{t("builder.presetPick", { n: storyCats.length })}</MewButton>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function sameTarget(a: DrawerTarget | null, b: DrawerTarget): boolean {
  if (!a || a.kind !== b.kind) return false
  if (a.kind === "part" || a.kind === "equip") {
    return (a as { slot: string }).slot === (b as { slot: string }).slot
  }
  return true
}
