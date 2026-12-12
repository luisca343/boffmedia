"use client"

import { useTranslations } from "next-intl"
import { usePcSection } from "../_hooks/usePcSection"
import { usePcUi } from "../_stores/pcUiStore"
import { ComparePanel } from "./ComparePanel"
import { useComparePicked } from "./CompareTray"
import { StateScreen } from "./StateScreen"
import { Button, Icon } from "./ui"

/** The Comparar section: the tray's picks (2 to 4) as a radar and stat rows. */
export function CompareView() {
  const t = useTranslations("pc")
  const { go } = usePcSection()
  const setCompare = usePcUi((s) => s.setCompare)
  const picked = useComparePicked()

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex flex-none flex-wrap items-center gap-2.5 px-3.5 pb-1 pt-3">
        <Button variant="neutral" size="sm" onClick={() => go("coleccion")}>
          <Icon name="chevL" size={14} />
          {t("compare.back")}
        </Button>
        <h1 className="font-pc-display text-lg font-bold text-pc-fg">{t("compare.sectionTitle")}</h1>
        <span className="font-pc-mono text-xs text-pc-fg-subtle">{t("compare.count", { count: picked.length })}</span>
        <span className="flex-1" />
        {picked.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => setCompare([])}>
            {t("compare.clear")}
          </Button>
        )}
      </div>

      {picked.length < 2 ? (
        <StateScreen
          icon="layers"
          title={t("compare.fewTitle")}
          body={t("compare.fewBody")}
          action={{ label: t("compare.toCollection"), onClick: () => go("coleccion"), icon: "arrowR" }}
        />
      ) : (
        <div className="min-h-0 flex-1 overflow-auto px-3.5 pb-3.5 pt-2">
          <div className="pc-glass overflow-hidden rounded-pc-lg">
            <ComparePanel mons={picked} />
          </div>
        </div>
      )}
    </div>
  )
}
