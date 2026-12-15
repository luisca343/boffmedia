"use client"

import { useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { MarketFilters } from "../../_hooks/useMarketUrl"
import { useConfig, useCreateSavedSearch, useSavedSearches } from "../../_hooks/queries"
import { useTypeName } from "../../_hooks/useTypeName"
import { SAVED_NAME_MAX, criteriaLabels, defaultSearchName, filtersToCriteria } from "../../_utils/criteria"
import { wpErrorKey } from "../../_utils/errors"
import { fmt } from "../../_utils/format"
import { Button, Icon, Modal, ModalHead, toast } from "../ui"

/**
 * «Guardar en Lo busco»: names the Mercado's current filters (default name from the
 * criteria) and decides whether to be notified. The criteria shown are exactly what is
 * stored. The cap (10) is shown up front and, if another tab filled it, the server's
 * WP_SAVED_LIMIT is mapped in the dialog, keeping what was typed.
 */
export function SaveSearchModal({ filters, onClose }: { filters: MarketFilters; onClose: () => void }) {
  const t = useTranslations("wigglypop")
  const config = useConfig()
  const saved = useSavedSearches()
  const create = useCreateSavedSearch()

  const criteria = useMemo(() => filtersToCriteria(filters), [filters])
  const typeName = useTypeName()
  const labels = useMemo(() => criteriaLabels(criteria, t, fmt, typeName), [criteria, t, typeName])
  const [name, setName] = useState(() => defaultSearchName(labels, t("lobusco.defaultName")))
  const [alerts, setAlerts] = useState(true)

  const max = config.data?.savedSearchMax ?? 10
  // While the server sends no alerts the dialog offers no switch and promises nothing.
  const alertsActive = config.data?.alertsActive === true
  const count = saved.data?.length ?? 0
  const full = saved.isSuccess && count >= max
  const cant = !name.trim() || full

  const save = () => {
    if (cant) return
    create.mutate(
      { name: name.trim().slice(0, SAVED_NAME_MAX), criteria, alerts },
      {
        onSuccess: () => {
          toast(t(alerts && alertsActive ? "toast.searchSavedAlerts" : "toast.searchSaved"), "success")
          onClose()
        },
      },
    )
  }

  return (
    <Modal label={t("saveSearch.title")} onClose={onClose}>
      <ModalHead title={t("saveSearch.title")} onClose={onClose} />
      <div className="wp-dlg-body">
        <label className="wp-field">
          <span className="wp-lab">{t("saveSearch.nameLabel")}</span>
          <input
            className="wp-inp"
            value={name}
            maxLength={SAVED_NAME_MAX}
            autoFocus
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && save()}
          />
        </label>
        <div className="wp-field">
          <span className="wp-lab">{t("saveSearch.criteriaLabel")}</span>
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
        {alertsActive ? (
          <button
            type="button"
            className={cn("wp-sw", alerts && "wp-on")}
            role="switch"
            aria-checked={alerts}
            onClick={() => setAlerts((v) => !v)}
          >
            <Icon name="bell" size={15} />
            {t("saveSearch.alertsLabel")}
            <span className="wp-track" />
          </button>
        ) : (
          <span className="wp-muted" style={{ fontSize: 13 }}>
            {t("lobusco.alertsInactive")}
          </span>
        )}
        <span className="wp-faint" style={{ fontSize: 12 }}>
          {full ? t("saveSearch.full", { max }) : saved.isSuccess ? t("saveSearch.used", { count, max }) : null}
        </span>
        {create.isError && (
          <div className="wp-verdict wp-low" role="alert">
            <Icon name="alert" size={15} />
            {t(wpErrorKey(create.error))}
          </div>
        )}
      </div>
      <div className="wp-dlg-foot">
        <Button variant="neutral" onClick={onClose}>
          {t("saveSearch.cancel")}
        </Button>
        <Button variant="accent" disabled={cant} loading={create.isPending} onClick={save}>
          {t("saveSearch.save")}
        </Button>
      </div>
    </Modal>
  )
}
