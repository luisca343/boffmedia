"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { useArcadeInventory, useArcadeUuid, useLootboxConfig } from "../_hooks/queries"
import { albumProgress } from "../_utils/album"
import { objetosStacks, ownedBoxes, resolveBoxes, totalBoxesOwned } from "../_utils/inventory"
import { Icon, type IconName } from "./ui"

interface PremiosTab {
  id: "cajas" | "objetos" | "album"
  href: string
  icon: IconName
}

const ROOT = "/smartrotom/arcade"

/** The tabs of Premios. The Álbum badge reads found/total. Deliveries live in the Objetos tray (Historial), not on a page of their own. */
const TABS: readonly PremiosTab[] = [
  { id: "cajas", href: `${ROOT}/loot`, icon: "Box" },
  { id: "objetos", href: `${ROOT}/coleccion`, icon: "Grid" },
  { id: "album", href: `${ROOT}/album`, icon: "Crown" },
]

/**
 * The one header of Premios: its title and a tab per page, with how many boxes and objects
 * the player holds. A shared component, not a route group, so /loot and /coleccion keep
 * their URLs. Counts are left out when signed out or not loaded: never a made-up 0.
 */
export function PremiosHeader() {
  const t = useTranslations("arcade")
  const pathname = usePathname() ?? ""
  const signedIn = Boolean(useArcadeUuid())
  const inventory = useArcadeInventory()
  const config = useLootboxConfig()

  const boxes = resolveBoxes(config.data)
  const album = albumProgress(boxes, inventory.data)
  const counts: Partial<Record<PremiosTab["id"], string>> =
    signedIn && inventory.isSuccess && config.isSuccess
      ? {
          cajas: String(totalBoxesOwned(ownedBoxes(inventory.data, boxes))),
          objetos: String(objetosStacks(inventory.data, boxes).length),
          album: `${album.found}/${album.total}`,
        }
      : {}

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <h1 className="font-ar-display text-[24px] font-normal leading-none text-ar-ink arq-699:text-[22px]">
        {t("premios.title")}
      </h1>

      <nav
        aria-label={t("premios.ariaLabel")}
        className="inline-flex gap-1 rounded-xl border-2 border-ar-line bg-ar-bg-2 p-1 arq-699:flex arq-699:w-full"
      >
        {TABS.map((tab) => {
          const Glyph = Icon[tab.icon]
          const on = pathname === tab.href || pathname.startsWith(`${tab.href}/`)
          const count = counts[tab.id]
          return (
            <Link
              key={tab.id}
              href={tab.href}
              aria-current={on ? "page" : undefined}
              className={cn(
                "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3.5 font-ar text-[15px] font-bold no-underline arq-699:min-h-11 arq-699:flex-1 arq-699:px-1.5",
                on ? "bg-ar-acc text-ar-acc-ink" : "text-ar-ink hover:bg-ar-hover",
              )}
            >
              <Glyph s={16} />
              {t(`premios.tabs.${tab.id}`)}
              {count !== undefined && <em className="font-ar-mono text-[12px] not-italic opacity-80">{count}</em>}
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
