"use client"

import { useTranslations } from "next-intl"
import type { Dispatch } from "@/app/smartrotom/trabajos/_hooks/useDispatch"

/** What the dispatch of Teras said about a rental or a job, in its own words, or that nothing came back. */
export function DispatchSaid({ dispatch }: { dispatch: Dispatch }) {
  const t = useTranslations("movil.rent")
  if (dispatch.status === "lost") {
    return (
      <div role="status" className="gj-said" data-kind="lost">
        <p>{t("lost")}</p>
        <button type="button" className="gj-link" onClick={dispatch.refresh}>
          {t("check")}
        </button>
      </div>
    )
  }
  return dispatch.message ? (
    <div role="status" className="gj-said" data-kind="server">
      <p>{dispatch.message}</p>
    </div>
  ) : null
}
