"use client"

import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { GOBIERNO_ROOT } from "../../_utils/boletinNav"
import { Button, Stamp } from "../boletin"

/**
 * «Acceso reservado»: shown instead of an area the caller has no rank for. It names the area, never
 * the post that would open it, and points to where a citizen can do everything they are allowed.
 */
export function AccessReserved({ area }: { area: "despacho" | "administracion" }) {
  const t = useTranslations("boletin.states")
  const ta = useTranslations("boletin.areas")
  const router = useRouter()
  return (
    <div className="page scroll">
      <div className="in" style={{ maxWidth: 560, paddingTop: 24 }}>
        <Stamp tone="bad" className="mb-[18px]">
          {t("noAccessKicker")}
        </Stamp>
        <h1 className="h1">{ta(area)}</h1>
        <p className="lead mt-3">{t("noAccessBody", { who: area === "despacho" ? t("noAccessOfficers") : t("noAccessAdmins") })}</p>
        <p className="mut mt-2.5">{t("noAccessHint")}</p>
        <Button tone="pri" className="mt-[18px]" onClick={() => router.push(GOBIERNO_ROOT)}>
          {t("noAccessCta")}
        </Button>
      </div>
    </div>
  )
}
