"use client"

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { usePokedexData } from "@/hooks/usePokedexData"
import { useSpriteManifestStore } from "@/stores/spriteManifestStore"
import { getResourceSpriteUrl, getSpriteUrl } from "@/utils/spriteUtils"
import { spriteVisibility } from "../../../dexUtils"
import type { GenderPalettes, PaletteInfo } from "./EntryVariantContext"
import { VariantsDialog } from "./VariantsDialog"
import { cellWidth, GRID_KEYS, moveGrid, NAME_H, NAMED_MAX, TRAY_GAP, trayModel, type Sweet, type TrayCell, type TrayRows } from "../_utils/variants"

// One component for everything that changes what the stage shows: Formas (links, each its own URL)
// and Paleta (state in EntryVariantContext). Sexo is the small control under them. The tray never
// inserts a line on a user action: its caption sits in the label row and has a fixed height.

/** A palette is identified by name AND sprite: the API can list one name twice with different sprites. */
export const sameTile = (a: PaletteInfo, b: PaletteInfo) => a.name === b.name && (a.sprite ?? "") === (b.sprite ?? "")

export function uniquePalettes(entry: GenderPalettes | undefined): PaletteInfo[] {
  if (!entry) return []
  // Dedupe exact repeats within a gender only: the same palette under another gender is a different variant.
  return entry.palettes.filter((palette, index, self) => index === self.findIndex((p) => sameTile(p, palette)))
}

// ---- Same breakpoint as the pk-compact variant -----------------------------------------------

const COMPACT = "(max-width: 1179.98px), (max-height: 560px)"
function subscribeCompact(listener: () => void) {
  const mq = window.matchMedia(COMPACT)
  mq.addEventListener("change", listener)
  return () => mq.removeEventListener("change", listener)
}
/** True under the pk-compact breakpoint (854x480, 200 % zoom). False on the server. */
export function usePkCompact(): boolean {
  return useSyncExternalStore(subscribeCompact, () => window.matchMedia(COMPACT).matches, () => false)
}

const SHORT = "(max-height: 440px)"
function subscribeShort(listener: () => void) {
  const mq = window.matchMedia(SHORT)
  mq.addEventListener("change", listener)
  return () => mq.removeEventListener("change", listener)
}
/** True when the window is 440 px tall or less (200 % zoom on the game window): the showcase drops its kicker line. */
export function usePkShort(): boolean {
  return useSyncExternalStore(subscribeShort, () => window.matchMedia(SHORT).matches, () => false)
}

function useWidth<T extends HTMLElement>(): [(node: T | null) => void, number] {
  const [width, setWidth] = useState(0)
  const observer = useRef<ResizeObserver | null>(null)
  const ref = useCallback((node: T | null) => {
    observer.current?.disconnect()
    observer.current = null
    if (!node) return
    const measure = () => setWidth((prev) => (prev === node.clientWidth ? prev : node.clientWidth))
    measure()
    observer.current = new ResizeObserver(measure)
    observer.current.observe(node)
  }, [])
  useEffect(() => () => observer.current?.disconnect(), [])
  return [ref, width]
}

// ---- The art of one variant ------------------------------------------------------------------

export type ArtSpec = {
  form: string
  palette: string
  /** The exact Pixelmon resource the API names for this gender + palette. */
  resource?: string
  /** A palette other than «none» the API gives no sprite for. */
  noArt?: boolean
  /** The form's own sprite URL, used before the manifest when there is no resource. */
  directUrl?: string
}

const REFOCUS = "pk-entry:refocus"

const SILHOUETTE = "brightness-0 drop-shadow-[0_0_1px_rgba(205,215,227,0.85)] invert-[.3]"

/**
 * The sprite of a variant at an exact box. A variant without art, or whose file fails to load,
 * is an honest placeholder of the same size: nothing around it moves.
 */
export function VariantArt({ dex, art, size, className = "" }: { dex: number; art: ArtSpec; size: number; className?: string }) {
  const t = useTranslations("pokedex")
  const { getPokemonStatus } = usePokedexData()
  const manifest = useSpriteManifestStore((state) => state.manifest)
  const silhouette = spriteVisibility(getPokemonStatus(dex, art.form), { hide: true }) === "silhouette"
  const url = useMemo(() => {
    if (art.noArt) return null
    const direct = art.directUrl ? (art.directUrl.startsWith("http") || art.directUrl.startsWith("/") ? art.directUrl : art.directUrl.replace(/\\/g, "/")) : null
    if (!manifest) return direct
    const exact = art.resource ? getResourceSpriteUrl(art.resource, { id: dex, form: art.form, palette: art.palette }) : null
    return exact ?? direct ?? getSpriteUrl({ id: dex, form: art.form, palette: art.palette })
  }, [manifest, dex, art.form, art.palette, art.resource, art.noArt, art.directUrl])
  const [failed, setFailed] = useState<string | null>(null)

  if (!url || failed === url) {
    return (
      <span role="img" aria-label={t("tray.noArt")} className={`grid flex-none place-items-center content-center gap-0.5 text-center text-pk-tx-3 ${className}`} style={{ width: size, height: size }}>
        <svg aria-hidden="true" width={Math.min(20, Math.round(size * 0.45))} height={Math.min(20, Math.round(size * 0.45))} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="3" strokeDasharray="3 3" />
          <path d="m9 9 6 6M15 9l-6 6" />
        </svg>
        {size >= 64 && <span className="text-[12px] leading-tight">{t("tray.noArt")}</span>}
      </span>
    )
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt=""
      draggable={false}
      onError={() => setFailed(url)}
      className={`block flex-none ${silhouette ? SILHOUETTE : ""} ${className}`}
      style={{ width: size, height: size, imageRendering: "pixelated" }}
    />
  )
}

// ---- The tray --------------------------------------------------------------------------------

export type TrayItem = {
  key: string
  label: string
  /** The name shown under the thumbnail and in the dialog when the key carries a group (Alcremie). */
  short?: string
  art: ArtSpec
  battleOnly?: boolean
  href?: string
  group?: Sweet | null
}

export type VariantTrayProps = {
  kind: "form" | "palette"
  dex: number
  /** The row label without the count: «Formas», «Paleta». */
  label: string
  items: TrayItem[]
  /** The most items this row ever holds on this entry (all genders): the slot is sized by it so nothing moves. */
  slotCount: number
  selected: number
  onPick?: (index: number) => void
  caption: string
  compact: boolean
}

/** Whole-tray row: label with the count and the caption, then the thumbnails in a slot of fixed height. */
export function VariantTray({ kind, dex, label, items, slotCount, selected, onPick, caption, compact }: VariantTrayProps) {
  const t = useTranslations("pokedex")
  const router = useRouter()
  const [measure, width] = useWidth<HTMLDivElement>()
  const slotNode = useRef<HTMLDivElement | null>(null)
  const ref = useCallback(
    (node: HTMLDivElement | null) => {
      slotNode.current = node
      measure(node)
    },
    [measure],
  )
  const [open, setOpen] = useState(false)
  const opener = useRef<HTMLButtonElement | null>(null)
  const wasOpen = useRef(false)
  const labelId = `tray-${kind}-${dex}`

  const cell: TrayCell = compact ? 36 : 44
  const rows: TrayRows = compact ? 1 : 2
  // Names under the thumbnails when there are few of them and there is room; compact keeps the caption line alone.
  const named = !compact && slotCount <= NAMED_MAX
  const cw = cellWidth(cell, named)
  const ch = named ? cell + NAME_H : cell
  const slot = trayModel(slotCount, 0, { rows, cell, width, named })
  const model = trayModel(items.length, selected, { rows, cell, width, named })
  const slotH = width === 0 ? ch : slot.rows * ch + (slot.rows - 1) * TRAY_GAP

  // The dialog gives focus back to the cell that opened it (the shell restores whatever was active).
  useEffect(() => {
    if (wasOpen.current && !open) opener.current?.focus()
    wasOpen.current = open
  }, [open])

  // Picking a form in the dialog navigates and the whole entry remounts: ask the next mount to put focus back on the tray.
  useEffect(() => {
    if (kind !== "form" || width === 0) return
    try {
      if (sessionStorage.getItem(REFOCUS) !== kind) return
      sessionStorage.removeItem(REFOCUS)
    } catch {
      return
    }
    slotNode.current?.querySelector<HTMLElement>("[aria-current=page]")?.focus()
  }, [kind, width])

  const pick = (index: number) => {
    const item = items[index]
    if (!item) return
    if (kind === "form") {
      if (item.href) router.push(item.href)
    } else onPick?.(index)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !GRID_KEYS.includes(e.key)) return
    const current = (e.target as HTMLElement).closest<HTMLElement>("[data-thumb]")
    if (!current) return
    e.preventDefault()
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-thumb]")]
    const next = moveGrid(all, current, e.key)
    if (next === current) return
    next.focus()
    if (kind === "palette") next.click()
  }

  return (
    <section aria-labelledby={labelId} className="flex min-w-0 flex-none flex-col gap-1.5" data-tray={kind}>
      <div className="flex h-[18px] items-baseline justify-between gap-2 text-[12px] leading-[18px]">
        <h3 id={labelId} className="m-0 flex-none text-[12px] font-semibold text-pk-tx-2">
          {label} <span className="font-pk-mono font-medium text-pk-tx-3">· {items.length}</span>
        </h3>
        <span data-caption className="min-w-0 truncate text-right text-pk-tx-3" title={caption}>
          {caption}
        </span>
      </div>
      <div
        ref={ref}
        role={kind === "palette" ? "radiogroup" : "group"}
        aria-labelledby={labelId}
        onKeyDown={onKeyDown}
        className="flex flex-wrap content-start overflow-hidden"
        style={{ height: slotH, gap: TRAY_GAP }}
      >
        {width > 0 &&
          model.visible.map((index) => {
            const item = items[index]
            const on = index === selected
            const common = {
              "data-thumb": "",
              "data-key": item.key,
              tabIndex: on ? 0 : -1,
              title: item.label + (item.battleOnly ? ` · ${t("tray.battleOnly")}` : ""),
              style: { width: cw, height: ch },
              className: `relative flex flex-none flex-col items-center justify-start overflow-hidden rounded-[7px] border text-center ${
                item.battleOnly ? "border-dashed border-pk-ln-3" : "border-pk-ln-1"
              } ${on ? "bg-pk-gr-3 shadow-[inset_0_0_0_2px_rgb(var(--pk-p-400))]" : "bg-pk-gr-2 hover:bg-pk-gr-3"}`,
            }
            const inner = (
              <>
                <span className="flex flex-none items-center justify-center" style={{ height: cell, width: cell }}>
                  <VariantArt dex={dex} art={item.art} size={cell - 8} />
                </span>
                {named && (
                  <span className="flex min-w-0 max-w-full flex-col px-0.5 leading-[14px]">
                    <span className={`truncate text-[12px] ${on ? "font-semibold text-pk-tx-1" : "font-medium text-pk-tx-2"}`}>{item.label}</span>
                    {item.battleOnly && <span className="text-[12px] leading-[14px] text-pk-tx-3">{t("tray.battleOnly")}</span>}
                  </span>
                )}
                {!named && on && <span aria-hidden="true" className="absolute inset-x-2 bottom-[2px] h-[2px] rounded-full bg-pk-primary-400" />}
                {!named && item.battleOnly && <span className="sr-only">{t("tray.battleOnly")}</span>}
                {item.art.noArt && !named && <span className="sr-only">{t("tray.noArt")}</span>}
              </>
            )
            return kind === "form" ? (
              <Link key={item.key} href={item.href ?? "#"} aria-current={on ? "page" : undefined} {...common}>
                {inner}
              </Link>
            ) : (
              <button key={item.key} type="button" role="radio" aria-checked={on} onClick={() => pick(index)} {...common}>
                {inner}
              </button>
            )
          })}
        {width > 0 && model.overflow && (
          <button
            ref={opener}
            type="button"
            data-thumb=""
            data-all=""
            aria-haspopup="dialog"
            tabIndex={-1}
            onClick={() => setOpen(true)}
            style={{ width: 2 * cw + TRAY_GAP, height: ch }}
            className="flex flex-none items-center justify-center rounded-[7px] border border-dashed border-pk-ln-3 px-1 text-[12px] font-semibold text-pk-primary-300 hover:bg-pk-gr-3"
          >
            {t("tray.seeAll", { count: items.length })}
          </button>
        )}
      </div>
      {open && (
        <VariantsDialog
          kind={kind}
          dex={dex}
          label={label}
          items={items}
          selected={selected}
          onPick={(index) => {
            if (kind === "form") {
              try {
                sessionStorage.setItem(REFOCUS, kind)
              } catch {
                // Private mode: focus simply is not restored.
              }
            }
            pick(index)
            setOpen(false)
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  )
}

// ---- Sexo ------------------------------------------------------------------------------------

export function GenderRow({
  dex,
  label,
  options,
  current,
  onPick,
  caption,
  disabled = false,
}: {
  dex: number
  label: string
  options: { value: string; label: string }[]
  current: string
  onPick: (value: string) => void
  caption: string
  /** A form with no gender choice: the row keeps its place and says so. */
  disabled?: boolean
}) {
  const id = `tray-gender-${dex}`
  return (
    <section aria-labelledby={id} className="flex h-8 min-w-0 flex-none items-center justify-between gap-2" data-tray="gender">
      <h3 id={id} className="sr-only">
        {label}
      </h3>
      <span data-caption className="min-w-0 truncate text-[12px] leading-[18px] text-pk-tx-3" title={caption}>
        {caption}
      </span>
      <div role="radiogroup" aria-labelledby={id} className="flex flex-none overflow-hidden rounded-[7px] border border-pk-ln-2">
        {options.map((option) => {
          const on = option.value === current
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={disabled}
              onClick={() => onPick(option.value)}
              className={`inline-flex h-8 ${disabled ? "min-w-[121px]" : "min-w-[56px]"} items-center justify-center gap-1.5 px-2.5 text-[12px] font-semibold ${
                disabled ? "text-pk-tx-3" : on ? "bg-pk-gr-3 text-pk-tx-1 shadow-[inset_0_0_0_2px_rgb(var(--pk-p-400))]" : "text-pk-tx-2 hover:bg-pk-gr-2"
              }`}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </section>
  )
}
