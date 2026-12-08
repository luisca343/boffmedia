"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon, Panel, type IconName } from "./ui"

interface PremiosTab {
  id: "cajas" | "objetos" | "entregas"
  href: string
  icon: IconName
}

const ROOT = "/smartrotom/arcade"

/** The tabs of Premios. */
const TABS: readonly PremiosTab[] = [
  { id: "cajas", href: `${ROOT}/loot`, icon: "Box" },
  { id: "objetos", href: `${ROOT}/coleccion`, icon: "Grid" },
  { id: "entregas", href: `${ROOT}/entregas`, icon: "Sparkle" },
]

/**
 * The one header of the Premios section: its title and a tab per page. A shared
 * component, not a route group, so /loot and /coleccion keep their URLs. Only
 * the active tab glows.
 */
export function PremiosHeader() {
  const t = useTranslations("arcade")
  const pathname = usePathname() ?? ""

  return (
    <Panel tone="deep" tight className="mb-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="ar-chrom font-ar-display text-[1.25rem] leading-none text-ar-ink min-[1100px]:text-[1.5rem]">{t("premios.title")}</h1>

        {/* Phones: three equal tabs on one row. */}
        <nav aria-label={t("premios.ariaLabel")} className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto">
          {TABS.map((tab) => {
            const Glyph = Icon[tab.icon]
            const on = pathname === tab.href || pathname.startsWith(`${tab.href}/`)
            return (
              <Link
                key={tab.id}
                href={tab.href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "ar-lift inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border px-2 font-ar text-[0.6875rem] font-semibold uppercase tracking-[0.06em] sm:gap-2 sm:px-4 sm:text-[0.75rem] sm:tracking-[0.08em]",
                  on
                    ? "border-ar-cyan/55 bg-ar-cyan/[.1] text-ar-cyan shadow-[0_0_18px_rgb(var(--ar-cyan)/.25),inset_0_-2px_0_rgb(var(--ar-cyan))]"
                    : "border-white/10 bg-white/[.04] text-ar-ink-muted hover:text-ar-ink",
                )}
              >
                <Glyph s={14} />
                {t(`premios.tabs.${tab.id}`)}
              </Link>
            )
          })}
        </nav>
      </div>
    </Panel>
  )
}
