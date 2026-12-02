"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { History } from "@boffmedia/ui"
import { usePokedexData } from "@/hooks/usePokedexData"
import { PokemonSprite } from "./PokemonSprite"
import { PokedexStatus } from "../dexUtils"
import { entryLabel } from "../_utils/entryNames"
import { recentHref, useRecentlyViewed } from "../_hooks/useRecentlyViewed"

/** Last entries opened in this browser, as a sprite grid. UNSEEN ones stay silhouettes. */
export function RecentlyViewed({ collapsed }: { collapsed: boolean }) {
  const t = useTranslations("pokedex")
  const recent = useRecentlyViewed()
  const { getPokemonStatus } = usePokedexData()
  const items = recent.slice(0, collapsed ? 4 : 6)

  if (collapsed && items.length === 0) return null

  return (
    <section className="flex flex-col gap-2" aria-label={t("sidebar.recentTitle")}>
      {collapsed ? (
        <div className="mx-2 mb-1 h-px bg-white/[0.06]" />
      ) : (
        <div className="flex items-center gap-2 px-2 text-xs text-pk-surface-400">
          <History className="h-3.5 w-3.5" aria-hidden="true" />
          {t("sidebar.recentTitle")}
        </div>
      )}
      {items.length === 0 ? (
        <p className="m-0 px-2 text-xs leading-snug text-pk-surface-400">{t("sidebar.recentEmpty")}</p>
      ) : (
        <div className={collapsed ? "grid grid-cols-1 gap-2 px-1" : "grid grid-cols-3 gap-2"}>
          {items.map((entry) => {
            const unseen = getPokemonStatus(entry.dex, entry.form) === PokedexStatus.UNSEEN
            const name = unseen ? "???" : entryLabel(t, entry.name, entry.form)
            const label = `#${String(entry.dex).padStart(4, "0")} ${name}`
            return (
              <Link
                key={`${entry.dex}:${entry.form}`}
                href={recentHref(entry)}
                title={label}
                aria-label={label}
                className="dex-recent-tile dex-focus"
              >
                <PokemonSprite
                  id={entry.dex}
                  form={entry.form}
                  palette="none"
                  width={collapsed ? 34 : 44}
                  height={collapsed ? 34 : 44}
                  hide={true}
                  inverted={true}
                  url={entry.spriteUrl}
                  className={unseen ? "opacity-40" : ""}
                />
              </Link>
            )
          })}
        </div>
      )}
    </section>
  )
}
