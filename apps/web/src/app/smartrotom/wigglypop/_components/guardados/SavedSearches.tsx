"use client"

import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { MARKET_PATH } from "../../_hooks/useMarketUrl"
import { useDeleteSavedSearch, useSavedSearches, useUpdateSavedSearch } from "../../_hooks/queries"
import { criteriaHref, criteriaLabels } from "../../_utils/criteria"
import { fmt } from "../../_utils/format"
import { Icon, toast } from "../ui"

/**
 * «Lo busco»: the player's saved searches, each with its criteria chips, an alerts switch,
 * Aplicar (the Mercado with those filters in the URL) and Borrar. The switch flips at once
 * and rolls back if the server refuses.
 */
export function SavedSearches() {
  const t = useTranslations("wigglypop")
  const router = useRouter()
  const { data, isLoading, isError, refetch } = useSavedSearches()
  const update = useUpdateSavedSearch()
  const remove = useDeleteSavedSearch()

  if (isLoading)
    return (
      <div className="wp-col" style={{ gap: 10, maxWidth: 900 }} aria-busy="true" aria-label={t("mercado.loadingAria")}>
        {[0, 1, 2].map((i) => (
          <div key={i} className="wp-sk" style={{ height: 68, borderRadius: 14 }} />
        ))}
      </div>
    )

  if (isError)
    return (
      <div className="wp-empty wp-bad" role="alert">
        <span className="wp-ring">
          <Icon name="alert" size={30} />
        </span>
        <h3>{t("lobusco.errorTitle")}</h3>
        <p>{t("mercado.errorBody")}</p>
        <button type="button" className="wp-btn wp-primary" onClick={() => void refetch()}>
          {t("mercado.retry")}
        </button>
      </div>
    )

  if (!data || data.length === 0)
    return (
      <div className="wp-empty">
        <span className="wp-ring">
          <Icon name="bookmark" size={30} />
        </span>
        <h3>{t("lobusco.emptyTitle")}</h3>
        <p>{t("lobusco.emptyBody")}</p>
        <button type="button" className="wp-btn wp-primary" onClick={() => router.push(MARKET_PATH)}>
          {t("common.exploreMarket")}
        </button>
      </div>
    )

  return (
    <div className="wp-col" style={{ gap: 10, maxWidth: 900 }}>
      <p className="wp-muted">{t("lobusco.intro")}</p>
      {data.map((s) => {
        const labels = criteriaLabels(s.criteria, t, fmt)
        return (
          <div key={s.id} className="wp-panel wp-pad wp-row wp-wrap" style={{ gap: "10px 16px" }}>
            <div className="wp-col wp-grow" style={{ gap: 6, minWidth: 200 }}>
              <b style={{ fontSize: 15.5 }}>{s.name}</b>
              <div className="wp-row wp-wrap" style={{ gap: 6 }}>
                {labels.length === 0 ? (
                  <span className="wp-chip wp-line">{t("lobusco.allMarket")}</span>
                ) : (
                  labels.map((l, i) => (
                    <span key={`${i}-${l}`} className="wp-chip wp-line">
                      {l}
                    </span>
                  ))
                )}
              </div>
            </div>
            <button
              type="button"
              className={cn("wp-sw", s.alerts && "wp-on")}
              style={{ width: "auto" }}
              role="switch"
              aria-checked={s.alerts}
              onClick={() =>
                update.mutate(
                  { id: s.id, alerts: !s.alerts },
                  {
                    onSuccess: () => toast(t(s.alerts ? "toast.alertsOff" : "toast.alertsOn"), "success"),
                    onError: () => toast(t("toast.searchUpdateError"), "error"),
                  },
                )
              }
            >
              <Icon name="bell" size={15} />
              {t("lobusco.alerts")}
              <span className="wp-track" />
            </button>
            <button type="button" className="wp-btn wp-sm" onClick={() => router.push(criteriaHref(s.criteria))}>
              {t("lobusco.apply")}
            </button>
            <button
              type="button"
              className="wp-ibtn wp-sm"
              aria-label={t("lobusco.deleteAria", { name: s.name })}
              disabled={remove.isPending && remove.variables === s.id}
              onClick={() =>
                remove.mutate(s.id, {
                  onSuccess: () => toast(t("toast.searchDeleted"), "success"),
                  onError: () => toast(t("toast.searchDeleteError"), "error"),
                })
              }
            >
              <Icon name="trash" size={16} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
