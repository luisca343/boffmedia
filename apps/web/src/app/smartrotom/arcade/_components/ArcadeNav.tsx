"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { activeNavId, NAV_ITEMS, type NavId } from "../_utils/nav"
import { Icon } from "./ui"

export interface ArcadeNavProps {
  /** Unopened boxes: the badge on Premios. */
  boxesOwned: number
  /** Today's prize is still uncollected: the badge on Hoy. */
  rewardReady: boolean
}

/**
 * The arcade's one nav: three plates (Hoy, Premios, Ajustes) in the marquee bar, and the
 * same three as a bottom bar under 700px. Glyph and label are always both in the DOM, so
 * every width has an accessible name without an aria-label that could drift from the text.
 * The brand lamp and the word sit in the same grid cell, before the plates.
 */
export function ArcadeNav({ boxesOwned, rewardReady }: ArcadeNavProps) {
  const t = useTranslations("arcade")
  const active = activeNavId(usePathname())

  const badges: Partial<Record<NavId, { count: number; sr: string }>> = {
    hoy: { count: rewardReady ? 1 : 0, sr: t("nav.badgeHoy") },
    premios: { count: boxesOwned, sr: t("nav.badgePremios", { count: boxesOwned }) },
  }

  return (
    <>
      <div className="relative z-[1] flex items-center gap-3 px-5 py-3 [grid-area:brand] arq-mid:px-3 arq-699:px-3">
        <i aria-hidden className="ar-lamp-brand h-[18px] w-[18px]" />
        <b className="font-ar-display text-[22px] font-normal leading-none text-ar-acc">{t("sidebar.arcade")}</b>
      </div>

      <nav
        aria-label={t("nav.label")}
        className={cn(
          "relative z-[1] flex items-center justify-center gap-2 px-2 [grid-area:nav] arq-mid:justify-start arq-mid:gap-1.5",
          "arq-699:z-40 arq-699:justify-stretch arq-699:gap-1 arq-699:border-t-2 arq-699:border-ar-line arq-699:bg-ar-bg arq-699:px-1.5 arq-699:pb-[env(safe-area-inset-bottom)] arq-699:pt-1.5",
        )}
      >
        {NAV_ITEMS.map((item) => {
          const Glyph = Icon[item.icon]
          const on = active === item.id
          const badge = badges[item.id]
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={on ? "page" : undefined}
              className={cn(
                "ar-plate relative inline-flex h-11 items-center gap-2 rounded-lg px-4 font-ar text-[15px] font-bold no-underline arq-mid:px-2.5 arq-mid:text-[13px]",
                "arq-699:h-14 arq-699:flex-1 arq-699:flex-col arq-699:justify-center arq-699:gap-0.5 arq-699:px-1 arq-699:text-[12px]",
              )}
            >
              <Glyph s={22} />
              <span>{t(item.labelKey)}</span>
              {badge && badge.count > 0 && (
                <>
                  <span
                    aria-hidden
                    className="grid h-5 min-w-5 place-items-center rounded-full bg-ar-pri px-1 font-ar-mono text-[12px] font-bold leading-none text-white arq-699:absolute arq-699:right-3 arq-699:top-1"
                  >
                    {badge.count}
                  </span>
                  <span className="sr-only">{badge.sr}</span>
                </>
              )}
            </Link>
          )
        })}
      </nav>
    </>
  )
}
