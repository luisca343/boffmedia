"use client"

import React from "react"
import { MewField } from "../mew-kit"
import { useToolT, MEWGENICS_NS } from "../i18n"
import { MewLazyCat } from "../paper"
import type { MewRec } from "../ui"

const TILE = 104

/**
 * Story cats as portraits, not as a list of ids.
 *
 * Every tile composites the real cat through the same mapping the codex fiche
 * uses, so what you pick is what you get.
 */
export function PresetGallery({
  presets,
  selected,
  onPick,
}: {
  presets: MewRec[]
  selected: string | null
  onPick: (id: string) => void
}) {
  const t = useToolT(MEWGENICS_NS)
  const [q, setQ] = React.useState("")

  const shown = React.useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return presets
    return presets.filter(
      (p) =>
        String(p.name || "").toLowerCase().includes(needle) ||
        String(p.id || "").toLowerCase().includes(needle),
    )
  }, [presets, q])

  return (
    <div className="mp-sec">
      <div className="mp-row">
        <MewField value={q} onChange={setQ} placeholder={t("builder.searchPresets")} clearLabel={t("roster.clearSearch")} />
        <span className="mp-cap">{shown.length}/{presets.length}</span>
      </div>
      {shown.length === 0 ? (
        <p className="mp-txt">{t("builder.noResults")}</p>
      ) : (
        <div className="mp-popts mp-popts-cats">
          {shown.map((preset) => (
            <PresetTile key={String(preset.id)} preset={preset} selected={selected === preset.id} onPick={() => onPick(String(preset.id))} />
          ))}
        </div>
      )}
    </div>
  )
}

function PresetTile({ preset, selected, onPick }: { preset: MewRec; selected: boolean; onPick: () => void }) {
  return (
    <button type="button" onClick={onPick} aria-pressed={selected} className={selected ? "mp-popt mp-popt-cat mp-on" : "mp-popt mp-popt-cat"}>
      <span className="mp-popt-art" style={{ height: TILE }}><MewLazyCat rec={preset} size={TILE} /></span>
      <b>{String(preset.name || preset.id)}</b>
    </button>
  )
}
