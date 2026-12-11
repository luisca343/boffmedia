"use client"

import { forwardRef, useEffect, useId, useRef } from "react"
import { useTranslations } from "next-intl"
import { useShortcuts } from "../_hooks/useShortcuts"

export type KeysScreen = "inicio" | "consulta" | "pokemon" | "habitats" | "progreso" | "other"

const ROWS: Record<KeysScreen, readonly string[]> = {
  other: ["nav", "search", "help", "close"],
  inicio: ["nav", "search", "help", "close", "boardMove", "boardOpen"],
  consulta: ["nav", "search", "help", "close", "tabs", "tiposGrid"],
  pokemon: ["nav", "search", "help", "close", "listMove", "trayMove", "trayOpen"],
  habitats: ["nav", "search", "help", "close", "habitatsOpen"],
  progreso: ["nav", "search", "help", "close", "progresoIndex", "regionGrid"],
}

/**
 * The «?» key and its panel: the shortcuts of the screen the player is on, and the switch that turns
 * the single-key ones off. A non-modal dialog under the key. On Inicio it is moved left of the
 * signals panel so it never covers the selected Pokémon's art (OI-01). The band owns `open` so the
 * `?` key can toggle it. `where` is the lit key's label.
 */
export const KeysPopover = forwardRef<HTMLButtonElement, { open: boolean; onOpenChange: (open: boolean) => void; where: string; screen: KeysScreen }>(
  function KeysPopover({ open, onOpenChange, where, screen }, ref) {
    const t = useTranslations("pokedex")
    const [shortcutsOn, setShortcutsOn] = useShortcuts()
    const titleId = useId()
    const panelId = useId()
    const root = useRef<HTMLDivElement>(null)
    const trigger = useRef<HTMLButtonElement | null>(null)
    const closeButton = useRef<HTMLButtonElement>(null)

    const close = (restoreFocus: boolean) => {
      onOpenChange(false)
      if (restoreFocus) trigger.current?.focus()
    }

    // Opening moves focus to the close button; Esc and a press outside close it.
    useEffect(() => {
      if (!open) return
      closeButton.current?.focus()
      const onKey = (e: KeyboardEvent) => {
        if (e.key !== "Escape") return
        e.preventDefault()
        onOpenChange(false)
        trigger.current?.focus()
      }
      const onPointer = (e: PointerEvent) => {
        if (root.current && !root.current.contains(e.target as Node)) onOpenChange(false)
      }
      document.addEventListener("keydown", onKey)
      document.addEventListener("pointerdown", onPointer)
      return () => {
        document.removeEventListener("keydown", onKey)
        document.removeEventListener("pointerdown", onPointer)
      }
    }, [open, onOpenChange])

    // On Inicio the signals panel (420 px, 264 under compact) sits under the key, so the panel moves
    // left of it. Phones stack the screen and keep the panel under the key.
    const place = screen === "inicio" ? "right-[416px] pk-compact:right-[260px] pk-phone:right-0" : "right-0"

    return (
      <div ref={root} className="relative">
        <button
          ref={(node) => {
            trigger.current = node
            if (typeof ref === "function") ref(node)
            else if (ref) ref.current = node
          }}
          type="button"
          onClick={() => onOpenChange(!open)}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          aria-keyshortcuts={shortcutsOn ? "?" : undefined}
          aria-label={t("band.keys")}
          title={t("band.keys")}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] border border-pk-band-ink/40 pk-tiny:w-7 text-[15px] font-bold text-pk-band-ink hover:bg-pk-band-ink/10 aria-expanded:bg-pk-key aria-expanded:text-pk-key-ink"
        >
          ?
        </button>
        {open && (
          <div
            id={panelId}
            role="dialog"
            aria-labelledby={titleId}
            className={`absolute top-[calc(100%+8px)] z-30 w-[min(320px,calc(100vw-24px))] rounded-[10px] border border-pk-ln-2 bg-pk-gr-2 p-3 text-pk-tx-1 pk-compact:w-[min(292px,calc(100vw-24px))] [&_*:focus-visible]:outline-pk-primary-300 ${place}`}
          >
            <div className="flex items-start justify-between gap-2">
              <h2 id={titleId} className="min-w-0 text-[14px] font-semibold leading-8">
                {t("teclas.title", { where })}
              </h2>
              <button
                ref={closeButton}
                type="button"
                onClick={() => close(true)}
                aria-label={t("teclas.close")}
                title={t("teclas.close")}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] text-pk-tx-2 hover:bg-pk-gr-3 hover:text-pk-tx-1"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>
            <dl className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-2 text-[13px]">
              {ROWS[screen].map((row) => (
                <div key={row} className="contents">
                  <dt>
                    <kbd className="whitespace-nowrap rounded border border-pk-ln-3 bg-pk-gr-3 px-1.5 py-0.5 font-pk-mono text-[12px] text-pk-tx-1">
                      {t(`teclas.row.${row}.k`)}
                    </kbd>
                  </dt>
                  <dd className="text-pk-tx-2">{t(`teclas.row.${row}.d`)}</dd>
                </div>
              ))}
            </dl>
            <button
              type="button"
              role="switch"
              aria-checked={shortcutsOn}
              onClick={() => setShortcutsOn(!shortcutsOn)}
              className="mt-3 flex min-h-8 w-full items-center justify-between gap-3 rounded-[7px] border-t border-pk-ln-1 pt-2 text-left text-[13px] text-pk-tx-1 hover:bg-pk-gr-3"
            >
              <span>{t("teclas.shortcuts")}</span>
              <span aria-hidden="true" className={`flex h-5 w-9 shrink-0 items-center rounded-[6px] border border-pk-ln-3 px-0.5 ${shortcutsOn ? "justify-end bg-pk-gr-3" : "justify-start bg-pk-gr-1"}`}>
                <span className={`h-3.5 w-3.5 rounded-[3px] ${shortcutsOn ? "bg-pk-tx-1" : "bg-pk-tx-3"}`} />
              </span>
            </button>
          </div>
        )}
      </div>
    )
  },
)
