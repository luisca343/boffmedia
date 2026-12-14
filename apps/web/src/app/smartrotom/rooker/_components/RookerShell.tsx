"use client"

import { useEffect, useRef, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Button, Icon, RookerMark } from "./ui"
import { Rail } from "./Rail"
import { TabBar } from "./TabBar"
import { ReadingPane, paneHosts } from "./ReadingPane"
import { usePane, usePaneHistory } from "../_hooks/usePane"
import { useRookerUuid } from "../_hooks/queries"
import { signInHere } from "../_hooks/useRequireSignIn"
import { usePaneStore } from "../_stores/paneStore"

/**
 * The three-part layout, and nothing else: rail | column | reading pane.
 *
 * It follows the box Rooker is drawn in, not the viewport (the `rkq-*` container
 * variants), so the Minecraft window and a desktop browser share one set of rules:
 *
 *   rkq-wide   264 / 720 / rest, 16px type
 *   (default)  236 / 640 / rest
 *   rkq-mid    72 (icons) / column / the pane at max(360px, 42%)
 *   rkq-sheet  56 (icons) / column; the pane is a 520px sheet over it, with a scrim
 *   rkq-phone  one column, a header and the TabBar; the pane is the whole screen
 *
 * Escape closes what is open, innermost first, and focus goes back to the control that
 * opened it. The Rotom connection banner is the platform's: while it shows it
 * grows --sr-nav-h, so the shell's height (layout-client) shrinks below it.
 */
export function RookerShell({ children }: { children: ReactNode }) {
  const t = useTranslations("rooker")
  const uuid = useRookerUuid()
  const { pane, overlay, close } = usePane()
  const openOverlay = usePaneStore((s) => s.openOverlay)
  usePaneHistory()

  const paneOpen = pane !== null || paneHosts(overlay)

  // Escape closes the pane (an overlay inside it first). The post menu handles its own
  // Escape first (capture phase).
  useEffect(() => {
    if (!paneOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return
      close()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [paneOpen, close])

  // Focus returns to whatever opened the pane once it is gone.
  const opener = useRef<HTMLElement | null>(null)
  const wasOpen = useRef(false)
  useEffect(() => {
    if (paneOpen && !wasOpen.current) opener.current = document.activeElement as HTMLElement | null
    if (!paneOpen && wasOpen.current) {
      if (opener.current?.isConnected) opener.current.focus()
      opener.current = null
    }
    wasOpen.current = paneOpen
  }, [paneOpen])

  return (
    <div
      className={cn(
        "relative mx-auto grid min-h-0 w-full max-w-[110rem] flex-1 grid-cols-[236px_minmax(0,640px)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)]",
        "rkq-wide:grid-cols-[264px_minmax(0,720px)_minmax(0,1fr)] rkq-wide:text-[16px]",
        "rkq-mid:grid-cols-[72px_minmax(0,1fr)_minmax(360px,42%)]",
        "rkq-sheet:grid-cols-[56px_minmax(0,1fr)]",
        "rkq-phone:grid-cols-[minmax(0,1fr)] rkq-phone:grid-rows-[minmax(0,1fr)_auto]",
      )}
    >
      <Rail />

      <main className="flex min-h-0 min-w-0 flex-col border-r border-rk-line rkq-sheet:border-r-0">
        <div className="hidden min-h-[3.25rem] flex-none items-center gap-2.5 border-b border-rk-line pl-3.5 pr-3 rkq-phone:flex">
          <span className="flex flex-1 items-center gap-2.5 text-rk-accent-ink">
            <RookerMark size={30} />
            <b className="font-rk-display text-[1.25rem] font-extrabold leading-none text-rk-fg">Rooker</b>
          </span>
          <button
            type="button"
            onClick={() => openOverlay("pantalla")}
            aria-label={t("nav.pantalla")}
            className="grid h-11 w-11 place-items-center rounded-rk text-rk-fg-muted transition-colors hover:bg-rk-elevated hover:text-rk-fg"
          >
            <Icon name="sliders" size={20} />
          </button>
        </div>

        {!uuid && (
          <div role="status" className="flex flex-none items-center gap-2.5 border-b border-rk-line bg-rk-card px-rk-x py-2.5 text-[0.84375rem] font-semibold">
            <Icon name="users" size={16} className="flex-none text-rk-fg-muted" />
            <span className="min-w-0 flex-1">{t("guest.banner")}</span>
            <Button variant="accent" size="sm" onClick={signInHere}>
              {t("nav.signIn")}
            </Button>
          </div>
        )}

        <div className="rk-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden">{children}</div>
      </main>

      {paneOpen && (
        <button
          type="button"
          onClick={close}
          aria-label={t("pane.close")}
          tabIndex={-1}
          className="absolute inset-y-0 left-14 right-0 z-[39] hidden cursor-default bg-black/55 rkq-sheet:block rkq-phone:hidden"
        />
      )}

      <ReadingPane />
      <TabBar />
    </div>
  )
}
