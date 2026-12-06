// Showcase specimen (phase 4, T9): display-only copy of the MH pieces; the tool uses packages/tools/mhwilds.
"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Button, Icon, IconButton, Seg, type IconName } from "@boffmedia/ui"
import { MH_HUE_SCOPE } from "@boffmedia/tools-mhwilds/ui/mh-helpers"

// v3 «Señal» — MH Wilds shared shell: persistent tool tabs + global favourite
// star. Prefix mh-tabs-shell / mh-favstar in mh-shell.css. The favourites store
// (mh_favs_v1) isn't wired locally — MhFavStar toggles its own state. [deferred]

const MH_TABS: { key: string; route: string; labelKey: string; icon: IconName }[] = [
  { key: "monsters", route: "/mhwilds/monsters", labelKey: "monsters", icon: "skull" },
  { key: "armas", route: "/mhwilds/tree", labelKey: "armas", icon: "sword" },
  { key: "armor", route: "/mhwilds/armor", labelKey: "armor", icon: "shield" },
  { key: "planner", route: "/mhwilds/builds/planner", labelKey: "planner", icon: "target" },
  { key: "caza", route: "/herramientas/mhwilds/caza", labelKey: "caza", icon: "hammer" },
  { key: "dano", route: "/herramientas/mhwilds/dano", labelKey: "dano", icon: "crosshair" },
]

const MH_INK = "text-[color:var(--mh-bright)] [[data-theme=light]_&]:text-[color:var(--mh-ink)]"

export function MhToolTabs({ go, active, onOpenFavs, favCount = 0 }: { go?: (route: string) => void; active?: string; onOpenFavs?: () => void; favCount?: number }) {
  const t = useTranslations("tools.mhwilds.shell")
  return (
    <div className="flex min-h-[2.875rem] items-center gap-1 border-b border-solid border-line bg-base-2 px-[clamp(0.625rem,2vw,1.5rem)]">
      <Button type="button" voice="quiet" size="sm" variant="ghost" title={t("back")} onClick={() => go && go("/mhwilds")} className="group mr-1.5 flex-none">
        <span className="grid h-[1.625rem] w-[1.625rem] flex-none place-items-center border border-solid border-[color:var(--mh-line)] bg-[var(--mh-soft)] text-[color:var(--mh-bright)] cut-seal cut-seal-edge seal-8 [--cut-line:var(--mh-line)]">
          <Icon name="skull" size={15} />
        </span>
        <span className="sr-only">{t("back")}</span>
        <span className="font-display text-15/none font-extrabold uppercase tracking-text text-txt group-hover:text-[color:var(--mh-bright)] max-[640px]:hidden">
          MH<em className={cn("not-italic", MH_INK)}>Wilds</em>
        </span>
      </Button>
      <div className="flex min-w-0 flex-1 items-center overflow-x-auto">
        <span className={MH_HUE_SCOPE}>
          <Seg
            size="sm"
            aria-label={t("ariaLabel")}
            value={active ?? ""}
            onChange={(key) => {
              const tab = MH_TABS.find((x) => x.key === key)
              if (tab && go) go(tab.route)
            }}
            options={MH_TABS.map((tab) => ({
              value: tab.key,
              label: (
                <>
                  <Icon name={tab.icon} size={15} />
                  {t(`tabs.${tab.labelKey}`)}
                </>
              ),
            }))}
          />
        </span>
      </div>
      <Button
        type="button"
        voice="quiet"
        size="sm"
        icon="star"
        onClick={onOpenFavs}
        title={t("favorites")}
        aria-label={t("favorites")}
        className={cn("relative ml-1.5 flex-none", favCount ? "text-[#ffcf5c]" : undefined)}
      >
        <span className="max-[640px]:hidden">{t("favorites")}</span>
        {favCount > 0 && <span className="inline-grid h-[1.0625rem] min-w-[1.0625rem] place-items-center bg-[var(--mh)] px-1 font-mono text-10/none font-bold text-[#05130c] [border-radius:9px]">{favCount}</span>}
      </Button>
    </div>
  )
}

export function MhFavStar({ type, id, label, meta, size = 15, defaultOn = false }: { type: string; id: string; label?: string; meta?: string; size?: number; defaultOn?: boolean }) {
  const t = useTranslations("tools.mhwilds.shell")
  const [on, setOn] = React.useState(defaultOn)
  const name = on ? t("removeFav") : t("addFav")
  return (
    <IconButton
      name="star"
      size="sm"
      voice="quiet"
      aria-pressed={on}
      aria-label={name}
      title={name}
      onClick={(e) => {
        e.stopPropagation()
        setOn((v) => !v)
      }}
      className={cn("flex-none", on ? "text-[#ffcf5c]" : "hover:text-[#ffcf5c]")}
    />
  )
}
