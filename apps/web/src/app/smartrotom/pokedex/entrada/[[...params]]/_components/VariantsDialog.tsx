"use client"

import { useMemo, useRef, useState, type KeyboardEvent } from "react"
import { useTranslations } from "next-intl"
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import { GRID_KEYS, groupBySweet, moveGrid } from "../_utils/variants"
import { VariantArt, type TrayItem } from "./VariantTray"

/**
 * Every form or palette at a size you can read, with names, a search and (Alcremie) one group per
 * sweet. Arrows move in two dimensions, Enter picks and closes, Esc closes. The tray gives focus
 * back to its «Ver las N» cell.
 */
export function VariantsDialog({
  kind,
  dex,
  label,
  items,
  selected,
  onPick,
  onClose,
}: {
  kind: "form" | "palette"
  dex: number
  label: string
  items: TrayItem[]
  selected: number
  onPick: (index: number) => void
  onClose: () => void
}) {
  const t = useTranslations("pokedex")
  const [query, setQuery] = useState("")
  const grid = useRef<HTMLDivElement | null>(null)

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items.map((item, index) => ({ item, index })).filter(({ item }) => !q || item.label.toLowerCase().includes(q) || item.key.toLowerCase().includes(q))
  }, [items, query])
  const groups = useMemo(() => groupBySweet(shown, ({ item }) => item.key), [shown])
  const grouped = groups.some((g) => g.sweet !== null)
  const anchor = shown.some((s) => s.index === selected) ? selected : shown[0]?.index

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !GRID_KEYS.includes(e.key)) return
    const current = (e.target as HTMLElement).closest<HTMLElement>("[data-cell]")
    if (!current) return
    e.preventDefault()
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-cell]")]
    moveGrid(all, current, e.key).focus()
  }

  return (
    <ModalShell
      onClose={onClose}
      label={t("variants.dialogLabel", { kind: label })}
      scope="pk-app font-pk"
      scrimClassName="z-[80] flex items-center justify-center bg-black/70 p-3"
      className="flex max-h-[min(640px,calc(100vh-24px))] w-[min(720px,100%)] flex-col overflow-hidden rounded-[10px] border border-pk-ln-2 bg-pk-gr-1 text-pk-tx-1 shadow-[0_8px_40px_rgba(0,0,0,.6)]"
    >
      <div className="flex flex-none items-center gap-3 border-b border-pk-ln-1 px-4 py-3 pk-compact:px-3 pk-compact:py-2">
        <h2 className="m-0 flex-none font-pc-display text-[18px] font-bold leading-none">
          {t("variants.title", { kind: label })} <span className="font-pk-mono text-[13px] font-medium text-pk-tx-3">· {items.length}</span>
        </h2>
        <label className="ml-auto min-w-0 flex-1 sm:max-w-[260px]">
          <span className="sr-only">{t("variants.search")}</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault()
                grid.current?.querySelector<HTMLElement>("[data-cell]")?.focus()
              } else if (e.key === "Enter" && shown.length > 0) {
                e.preventDefault()
                onPick(shown[0].index)
              }
            }}
            placeholder={t("variants.search")}
            className="h-8 w-full rounded-[7px] border border-pk-ln-2 bg-pk-gr-0 px-2.5 text-[13px] text-pk-tx-1 placeholder:text-pk-tx-3"
          />
        </label>
        <button type="button" onClick={onClose} className="inline-flex h-8 flex-none items-center rounded-[7px] border border-pk-ln-3 px-3 text-[13px] font-semibold text-pk-tx-1 hover:bg-pk-gr-3">
          {t("variants.close")}
        </button>
      </div>
      <div ref={grid} onKeyDown={onKeyDown} className="min-h-0 flex-1 overflow-y-auto p-4 pk-compact:p-3">
        {shown.length === 0 ? (
          <p className="m-0 py-6 text-center text-[13px] text-pk-tx-2">{t("variants.none")}</p>
        ) : (
          groups.map((group) => (
            <section key={group.sweet ?? "none"} className="mb-4 last:mb-0" aria-label={grouped ? (group.sweet ? t(`variants.sweet.${group.sweet}`) : t("variants.sweet.other")) : undefined}>
              {grouped && (
                <h3 className="m-0 mb-2 text-[12px] font-semibold text-pk-tx-2">
                  {group.sweet ? t(`variants.sweet.${group.sweet}`) : t("variants.sweet.other")} <span className="font-pk-mono font-medium text-pk-tx-3">· {group.items.length}</span>
                </h3>
              )}
              <div role={kind === "palette" ? "radiogroup" : "group"} aria-label={label} className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-1.5 pk-compact:grid-cols-[repeat(auto-fill,minmax(76px,1fr))]">
                {group.items.map(({ item: { item, index } }) => {
                  const on = index === selected
                  return (
                    <button
                      key={item.key}
                      type="button"
                      data-cell=""
                      role={kind === "palette" ? "radio" : undefined}
                      aria-checked={kind === "palette" ? on : undefined}
                      aria-current={kind === "form" && on ? "true" : undefined}
                      tabIndex={index === anchor ? 0 : -1}
                      onClick={() => onPick(index)}
                      className={`flex min-h-[88px] flex-col items-center gap-1 rounded-[7px] border px-1 pb-1.5 pt-1.5 text-center ${
                        item.battleOnly ? "border-dashed border-pk-ln-3" : "border-pk-ln-1"
                      } ${on ? "bg-pk-gr-3 shadow-[inset_0_0_0_2px_rgb(var(--pk-p-400))]" : "bg-pk-gr-2 hover:bg-pk-gr-3"}`}
                    >
                      <VariantArt dex={dex} art={item.art} size={56} />
                      <span className="w-full truncate text-[12px] font-medium leading-[14px] text-pk-tx-1">{grouped && item.short ? item.short : item.label}</span>
                      {item.battleOnly && <span className="text-[12px] leading-[14px] text-pk-tx-3">{t("tray.battleOnly")}</span>}
                      {item.art.noArt && <span className="text-[12px] leading-[14px] text-pk-tx-3">{t("tray.noArtShort")}</span>}
                    </button>
                  )
                })}
              </div>
            </section>
          ))
        )}
      </div>
    </ModalShell>
  )
}
