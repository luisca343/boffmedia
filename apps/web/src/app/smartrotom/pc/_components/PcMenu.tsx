"use client"

import { useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { usePcUi } from "../_stores/pcUiStore"
import { Button, Icon, Switch, type IconName } from "./ui"

export interface PcMenuProps {
  onOpenCommands: () => void
  onOpenHelp: () => void
}

type View = "menu" | "settings"

/** `idle` shows nothing: before the first load there is nothing to report yet. */
const SYNC_LABEL = {
  idle: null,
  saving: "menu.sync.saving",
  saved: "menu.sync.saved",
  error: "menu.sync.error",
} as const

/** The sidebar's foot: commands, the few settings the PC has, and help. */
export function PcMenu({ onOpenCommands, onOpenHelp }: PcMenuProps) {
  const t = useTranslations("pc")
  const tileMarks = usePcUi((s) => s.tileMarks)
  const setTileMarks = usePcUi((s) => s.setTileMarks)
  const sound = usePcUi((s) => s.sound)
  const syncState = usePcUi((s) => s.syncState)
  const setSound = usePcUi((s) => s.setSound)

  const [open, setOpen] = useState(false)
  const [view, setView] = useState<View>("menu")
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: Event) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener("pointerdown", onDown)
    return () => window.removeEventListener("pointerdown", onDown)
  }, [open])

  const close = () => {
    setOpen(false)
    setView("menu")
  }

  const choose = (action: () => void) => () => {
    close()
    action()
  }

  const ITEMS: Array<{ icon: IconName; label: string; run: () => void }> = [
    { icon: "command", label: t("menu.commands"), run: choose(onOpenCommands) },
    { icon: "settings", label: t("menu.settings"), run: () => setView("settings") },
    { icon: "keyboard", label: t("menu.help"), run: choose(onOpenHelp) },
  ]

  const sync = SYNC_LABEL[syncState]

  return (
    <div ref={rootRef} className="relative">
      <Button
        ref={buttonRef}
        variant="ghost"
        size="sm"
        active={open}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("menu.aria")}
        title={t("menu.aria")}
        onClick={() => (open ? close() : setOpen(true))}
        className="w-full justify-start"
      >
        <Icon name="menu" size={16} />
        <span className="pcq-999:hidden">{t("menu.button")}</span>
      </Button>

      {open && (
        <div
          role="menu"
          onKeyDown={(e) => {
            if (e.key !== "Escape") return
            e.stopPropagation()
            close()
            buttonRef.current?.focus()
          }}
          className="absolute bottom-full left-0 z-40 mb-2 w-[16.5rem] pcq-699:left-auto pcq-699:right-0 animate-pc-slide-up rounded-xl border border-pc-line-strong bg-pc-panel-solid p-[0.4375rem] shadow-[0_24px_60px_-20px_rgb(0_0_0_/_.8)] motion-reduce:animate-none"
        >
          {view === "menu" ? (
            ITEMS.map(({ icon, label, run }) => (
              <Button key={icon} variant="ghost" role="menuitem" onClick={run} className="w-full justify-start">
                <Icon name={icon} size={15} className="text-pc-fg-subtle" />
                {label}
              </Button>
            ))
          ) : (
            <div className="flex flex-col gap-1">
              <Button variant="ghost" size="sm" onClick={() => setView("menu")} className="w-full justify-start">
                <Icon name="chevL" size={14} />
                {t("menu.settings")}
              </Button>
              <div className="flex items-center justify-between gap-3 px-2.5 py-2 text-[0.8125rem] text-pc-fg">
                <span>{t("menu.tileMarks")}</span>
                <Switch checked={tileMarks} onChange={setTileMarks} label={t("menu.tileMarks")} />
              </div>
              <ul aria-label={t("menu.legend.title")} className="mx-2.5 mb-1 flex flex-col gap-1 border-b border-pc-line pb-2 text-xs text-pc-fg-muted">
                <li className="flex items-center gap-2">
                  <Icon name="sparkles" size={12} fill="currentColor" className="text-pc-amber" />
                  {t("menu.legend.shiny")}
                </li>
                <li className="flex items-center gap-2">
                  <Icon name="package" size={12} className="text-pc-amber" />
                  {t("menu.legend.item")}
                </li>
                <li className="flex items-center gap-2">
                  <Icon name="heart" size={12} fill="currentColor" className="text-pc-bad" />
                  {t("menu.legend.favorite")}
                </li>
                <li className="flex items-center gap-2">
                  <span className="rounded bg-pc-accent px-1 text-[0.6875rem] font-bold leading-[0.875rem] text-pc-bg">{t("nuevo.mark")}</span>
                  {t("menu.legend.nuevo")}
                </li>
              </ul>
              <div className="flex items-center justify-between gap-3 px-2.5 py-2 text-[0.8125rem] text-pc-fg">
                <span>{t("menu.sound")}</span>
                <Switch checked={sound} onChange={setSound} label={t("menu.sound")} />
              </div>
            </div>
          )}
          {sync && (
            <p
              role="status"
              className={`mt-1 border-t border-pc-line px-2.5 pt-2 pb-1 text-[0.75rem] ${
                syncState === "error" ? "text-pc-bad" : "text-pc-fg-subtle"
              }`}
            >
              {t(sync)}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
