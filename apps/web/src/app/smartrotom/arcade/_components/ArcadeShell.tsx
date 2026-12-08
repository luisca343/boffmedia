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
 * The `.ar-app` scope root: every `ar-*` token resolves from the CSS vars this
 * class declares, so nothing arcade-flavoured renders outside it. It also
 * carries the two preference switches the token layer reads — `data-scanlines`
 * and `data-motion`.
 *
 * DOM order is the reading and tab order: skip link, HUD, offline banner, main,
 * nav. CSS grid puts the nav back on the left (rail) or the bottom (tab bar).
 * The HUD and the nav both need the streak and the inventory, so they are
 * fetched once here; TanStack dedupes the same keys used by the screens below.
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
    <div
      className="ar-app ar-canvas grid h-full min-h-0 grid-cols-1 grid-rows-[auto_auto_minmax(0,1fr)_auto] font-ar text-ar-ink sm:grid-cols-[4.75rem_minmax(0,1fr)] sm:grid-rows-[auto_auto_minmax(0,1fr)] min-[1100px]:grid-cols-[14.5rem_minmax(0,1fr)]"
      data-scanlines={scanlines}
      data-motion={motion ? "on" : "off"}
    >
      <ToastProvider>
        <a
          href="#arcade-main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:border focus:border-ar-cyan focus:bg-ar-void focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-ar-cyan"
        >
          {t("shell.skipToContent")}
        </a>

        <ArcadeHud
          streak={streak.data}
          signedIn={signedIn}
          loading={signedIn && streak.isLoading}
          online={online}
          syncing={inFlight > 0}
          failed={streak.isError || inventory.isError || lootConfig.isError}
        />

        <div className="sm:col-start-2 sm:row-start-2">
          {!online && <OfflineBanner onRetry={() => void qc.refetchQueries({ queryKey: ["arcade"] })} />}
        </div>

        <main
          id="arcade-main"
          ref={mainRef}
          tabIndex={-1}
          className="min-h-0 min-w-0 overflow-y-auto overscroll-y-contain px-3 pb-4 pt-3.5 sm:col-start-2 sm:row-start-3 sm:px-4 sm:pb-6 min-[1100px]:px-7 min-[1100px]:pt-6"
        >
          {children}
        </main>

        <ArcadeNav boxesOwned={owned} rewardReady={signedIn && Boolean(streak.data && !streak.data.claimedToday)} />
      </ToastProvider>
    </div>
  )
}
