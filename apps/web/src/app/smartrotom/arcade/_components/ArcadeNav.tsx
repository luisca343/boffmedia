"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { activeNavId, NAV_ITEMS, type NavId } from "../_utils/nav"
import { Icon } from "./ui"

export interface ArcadeNavProps {
  /** Unopened boxes — the badge on Premios. */
  boxesOwned: number
  /** Today's streak reward is still unclaimed — the badge on Racha. */
  rewardReady: boolean
}

/**
 * The arcade's one nav. Three skins of the same markup: a labelled rail from
 * 1100px, an icon rail with a short label from 640px, a bottom tab bar below.
 * The glyph and the label are always both in the DOM, so every width has an
 * accessible name without an aria-label that could drift from the text.
 */
export function ArcadeNav({ boxesOwned, rewardReady }: ArcadeNavProps) {
  const t = useTranslations("arcade")
  const active = activeNavId(usePathname())

  const badges: Partial<Record<NavId, number>> = {
    racha: rewardReady ? 1 : 0,
    premios: boxesOwned,
  }

  return (
    <nav
      aria-label={t("nav.label")}
      className={cn(
        "ar-rail-bg z-40 border-t",
        "fixed inset-x-0 bottom-0 h-[var(--ar-tabbar-h)] pb-[env(safe-area-inset-bottom)]",
        "sm:static sm:col-start-1 sm:row-span-3 sm:row-start-1 sm:h-screen sm:self-start sm:border-r sm:border-t-0 sm:pb-0",
        "sm:sticky sm:top-0",
        "bg-[#0b0526] sm:bg-transparent",
      )}
    >
      <div className="flex h-full flex-row gap-0.5 px-1.5 py-1.5 sm:flex-col sm:gap-1.5 sm:px-2 sm:py-[1.125rem] min-[1100px]:px-3.5">
        <div className="hidden items-center justify-center gap-2.5 px-2 pb-4 text-ar-cyan sm:flex min-[1100px]:justify-start">
          <Icon.Joystick s={26} />
          <span className="hidden font-ar-display text-[0.9375rem] text-ar-ink min-[1100px]:inline">ARCADE</span>
        </div>

        {NAV_ITEMS.map((item) => {
          const Glyph = Icon[item.icon]
          const on = active === item.id
          const badge = badges[item.id] ?? 0
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={on ? "page" : undefined}
              className={cn(
                "ar-lift relative flex min-h-[3.25rem] flex-1 flex-col items-center justify-center gap-0.5 rounded-[10px] border px-1 text-[0.6875rem] font-semibold sm:min-h-[3.5rem] sm:flex-none",
                "min-[1100px]:min-h-[2.875rem] min-[1100px]:flex-none min-[1100px]:flex-row min-[1100px]:justify-start min-[1100px]:gap-3 min-[1100px]:px-3 min-[1100px]:text-[0.9375rem]",
                on
                  ? "border-ar-cyan/35 bg-ar-cyan/[.08] text-ar-cyan shadow-[0_0_18px_rgb(var(--ar-cyan)/.18),inset_0_-3px_0_rgb(var(--ar-cyan))] sm:shadow-[0_0_18px_rgb(var(--ar-cyan)/.18),inset_3px_0_0_rgb(var(--ar-cyan))]"
                  : "border-transparent text-ar-ink-muted hover:bg-ar-violet/[.12] hover:text-ar-ink",
              )}
            >
              <span className="relative inline-flex shrink-0">
                <Glyph s={22} />
                {badge > 0 && (
                  <span
                    aria-hidden
                    className="absolute -right-2 -top-1.5 grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-full bg-ar-magenta px-1 font-ar-mono text-[0.6875rem] font-bold leading-none text-ar-on-accent min-[1100px]:hidden"
                  >
                    {badge}
                  </span>
                )}
              </span>
              <span>{t(item.labelKey)}</span>
              {badge > 0 && (
                <>
                  <span
                    aria-hidden
                    className="ml-auto hidden h-5 min-w-5 place-items-center rounded-full bg-ar-magenta px-1.5 font-ar-mono text-[0.75rem] font-bold leading-none text-ar-on-accent min-[1100px]:grid"
                  >
                    {badge}
                  </span>
                  <span className="sr-only">{t("nav.badgePending", { count: badge })}</span>
                </>
              )}
            </Link>
          )
        })}

        <div className="mt-5 hidden border-t border-ar-violet/20 px-2 pt-3.5 font-ar text-[0.8125rem] leading-relaxed text-ar-ink-muted min-[1100px]:block">
          {t("common.freeToPlayDesc")}
        </div>
      </div>
    </nav>
  )
}
