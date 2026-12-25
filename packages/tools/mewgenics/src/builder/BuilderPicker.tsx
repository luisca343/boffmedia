"use client"

import React from "react"
import { useToolT, MEWGENICS_NS } from "../i18n"
import { MewButton, MewField } from "../mew-kit"
import { MewHeading, MewMini } from "../paper"
import { mewBadges } from "../record-face"
import { PartThumbnailGrid } from "../cat/part-picker"
import type { MewRec } from "../mew-util"
import { GENETIC_PALETTES, PART_CLIPS, SLOT_DRAWN_ON_CAT, itemFrame, type BuilderState, type DrawerTarget, type EquipSlot, type PartSlot } from "./builder-state"
import { PresetGallery } from "./PresetGallery"
import { usePaletteColors } from "./usePaletteColors"

const FALLBACK_SWATCH = "linear-gradient(135deg,#888 0 50%,#666 50% 100%)"
const equipKey = (slot: EquipSlot) => `builder.equip${slot.charAt(0).toUpperCase()}${slot.slice(1)}`

/** Coat colours as drops of enamel. `from`/`to` are rows of the game's palette. */
export function CoatSwatches({ from = 0, to, selected, onPick }: { from?: number; to?: number; selected: number; onPick: (i: number) => void }) {
  const t = useToolT(MEWGENICS_NS)
  const colors = usePaletteColors()
  const end = Math.min(to ?? Infinity, colors.length || GENETIC_PALETTES)
  return (
    <div className="mp-coats">
      {Array.from({ length: Math.max(0, end - from) }, (_, i) => i + from).map((i) => (
        <button key={i} type="button" className={selected === i ? "mp-swatch mp-on" : "mp-swatch"} style={{ backgroundImage: colors[i] || FALLBACK_SWATCH }} title={`#${i}`} aria-label={`${t("builder.palette")} #${i}`} aria-pressed={selected === i} onClick={() => onPick(i)} />
      ))}
    </div>
  )
}

/**
 * The picker takes the slots' place on the sheet: the cat stays in sight, so a
 * pick is seen landing, and "done" brings the slots back.
 */
export function BuilderPicker({ target, state, equipItems, storyCats, selectedPreset, onClose, onPartChange, onEquip, onPaletteChange, onLoadPreset }: {
  target: DrawerTarget
  state: BuilderState
  equipItems: Record<EquipSlot, MewRec[]>
  storyCats: MewRec[]
  selectedPreset: string | null
  onClose: () => void
  onPartChange: (slot: PartSlot, frame: number) => void
  onEquip: (slot: EquipSlot, frame: number | null) => void
  onPaletteChange: (index: number) => void
  onLoadPreset: (id: string) => void
}) {
  const t = useToolT(MEWGENICS_NS)

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose() }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])

  const title = target.kind === "part" ? t(`builder.parts.${target.slot}`)
    : target.kind === "equip" ? t(equipKey(target.slot))
    : target.kind === "palette" ? t("builder.palette")
    : t("builder.presets")

  return (
    <div className="mp-picker">
      <div className="mp-spread">
        <MewHeading level={3} title={title} />
        <MewButton variant="mustard" size="sm" onClick={onClose}>{t("builder.done")}</MewButton>
      </div>
      {target.kind === "part" && (
        <PartThumbnailGrid
          key={target.slot}
          value={state.parts[target.slot] ?? 1}
          onChange={(frame) => onPartChange(target.slot, frame)}
          clipName={PART_CLIPS[target.slot].clipName}
          tileSize={92}
          scrollClassName="mp-parts-tall"
        />
      )}
      {target.kind === "equip" && <EquipmentGrid key={target.slot} slot={target.slot} items={equipItems[target.slot]} current={state.equipment[target.slot]} onEquip={onEquip} />}
      {target.kind === "palette" && (
        <>
          <span className="mp-cap">{t("builder.paletteStandard")}</span>
          <CoatSwatches to={GENETIC_PALETTES} selected={state.palette} onPick={onPaletteChange} />
          <span className="mp-cap">{t("builder.paletteSpecial")}</span>
          <CoatSwatches from={GENETIC_PALETTES} selected={state.palette} onPick={onPaletteChange} />
        </>
      )}
      {target.kind === "presets" && <PresetGallery presets={storyCats} selected={selectedPreset} onPick={onLoadPreset} />}
    </div>
  )
}

function EquipmentGrid({ slot, items, current, onEquip }: { slot: EquipSlot; items: MewRec[]; current: number | undefined; onEquip: (slot: EquipSlot, frame: number | null) => void }) {
  const t = useToolT(MEWGENICS_NS)
  const [q, setQ] = React.useState("")
  const needle = q.trim().toLowerCase()
  const shown = needle ? items.filter((i) => String(i.name || i.id).toLowerCase().includes(needle)) : items
  return (
    <>
      <p className="mp-txt">{t(SLOT_DRAWN_ON_CAT[slot] ? "builder.equipOnCat" : "builder.equipSideOnly")}</p>
      <div className="mp-row">
        <MewField value={q} onChange={setQ} placeholder={t("builder.searchItems")} clearLabel={t("roster.clearSearch")} />
        <span className="mp-cap">{shown.length}/{items.length}</span>
      </div>
      <div className="mp-popts">
        <button type="button" className={current == null ? "mp-popt mp-none mp-on" : "mp-popt mp-none"} aria-pressed={current == null} onClick={() => onEquip(slot, null)}>{t("builder.none")}</button>
        {shown.map((item) => {
          const frame = itemFrame(item)
          if (frame == null) return null
          return (
            <button key={item.id} type="button" className={current === frame ? "mp-popt mp-on" : "mp-popt"} aria-pressed={current === frame} onClick={() => onEquip(slot, frame)}>
              <MewMini cat="items" rec={item} />
              <span className="mp-ct">
                <b>{item.name || item.id}</b>
                <span className="mp-txt">{mewBadges(t, "items", item).slice(1).map((b) => b.label).join(" · ")}</span>
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}

/** One line of the sheet: what the slot wears and a way to change it. */
export function SlotRow({ art, label, text, value, active, onClick }: { art: React.ReactNode; label: string; text?: string; value?: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" className={active ? "mp-slot mp-on" : "mp-slot"} aria-pressed={active} onClick={onClick}>
      {art}
      <span className="mp-ct"><b>{label}</b>{text && <span className="mp-txt">{text}</span>}</span>
      {value && <span className="mp-v">{value}</span>}
    </button>
  )
}
export { equipKey }
