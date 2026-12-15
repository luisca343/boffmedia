"use client"

import { useIsFetching, useQueryClient } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { usePathname } from "next/navigation"
import { useLayoutEffect, useRef, type ReactNode } from "react"
import { useArcadePrefs } from "../_hooks/useArcadePrefs"
import { useArcadeInventory, useArcadeStreak, useArcadeUuid, useLootboxConfig } from "../_hooks/queries"
import { useOnline } from "../_hooks/useOnline"
import { ToastProvider } from "../_hooks/useToast"
import { ownedBoxes, resolveBoxes, totalBoxesOwned } from "../_utils/inventory"
import { ArcadeHud } from "./ArcadeHud"
import { ArcadeNav } from "./ArcadeNav"
import { OfflineBanner } from "./OfflineBanner"

/**
 * The `.ar-app` scope root and the dark room around it. Every `ar-*` token resolves from
 * the CSS vars `.ar-app` declares, so nothing arcade-flavoured renders outside it. It also
 * carries the two preference switches the token layer reads: `data-lights` (Luces) and
 * `data-motion` (Movimiento). `.ar-app` is the size container the `arq-*` / `arw-*`
 * variants read; `.ar-frame` inside it is the grid (and the 1920px zoom).
 *
 * DOM order is the reading and tab order: skip link, brand, nav, HUD, offline banner, main.
 * The nav is plates in the marquee bar, and a bottom bar under 700px.
 * The HUD and the nav both need the streak and the inventory, so they are fetched once
 * here; TanStack dedupes the same keys used by the screens below.
 */
export function ArcadeShell({ children }: { children: ReactNode }) {
  const t = useTranslations("arcade")
  const { scanlines, motion } = useArcadePrefs()
  const qc = useQueryClient()
  const uuid = useArcadeUuid()
  const streak = useArcadeStreak()
  const inventory = useArcadeInventory()
  const lootConfig = useLootboxConfig()
  const online = useOnline()
  const inFlight = useIsFetching({ queryKey: ["arcade"] })
  const pathname = usePathname()
  const mainRef = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    mainRef.current?.scrollTo(0, 0)
  }, [pathname])

  const boxes = resolveBoxes(lootConfig.data)
  const owned = totalBoxesOwned(ownedBoxes(inventory.data, boxes))
  const signedIn = Boolean(uuid)

  return (
    <div className="ar-room h-full min-h-0 overflow-hidden">
      <div
        className="ar-app h-full min-h-0 font-ar text-ar-ink"
        data-lights={scanlines}
        data-motion={motion ? "on" : "off"}
      >
        <div className="ar-frame">
          <ToastProvider>
            <a
              href="#arcade-main"
              className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:border-2 focus:border-ar-acc focus:bg-ar-bg focus:px-4 focus:py-2.5 focus:text-sm focus:font-bold focus:text-ar-acc"
            >
              {t("shell.skipToContent")}
            </a>

            <ArcadeNav boxesOwned={owned} rewardReady={signedIn && Boolean(streak.data && !streak.data.claimedToday)} />

            <ArcadeHud
              streak={streak.data}
              signedIn={signedIn}
              online={online}
              syncing={inFlight > 0}
              failed={streak.isError || inventory.isError || lootConfig.isError}
            />

            <div className="relative z-[1] [grid-area:ban]">
              {!online && <OfflineBanner onRetry={() => void qc.refetchQueries({ queryKey: ["arcade"] })} />}
            </div>

            <main
              id="arcade-main"
              ref={mainRef}
              tabIndex={-1}
              className="relative z-[1] min-h-0 min-w-0 overflow-y-auto overscroll-y-contain px-3 pb-6 pt-4 outline-none [grid-area:main] arw-1100:px-8 arw-1100:pt-6"
            >
              {children}
            </main>
          </ToastProvider>
        </div>
      </div>
    </div>
  )
}
