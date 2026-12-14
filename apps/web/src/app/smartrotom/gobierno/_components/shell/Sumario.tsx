"use client"

import { useEffect, useMemo, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { useServicio } from "../../_hooks/queries"
import { useCases } from "../../_hooks/useCases"
import { useGobMe } from "../../_hooks/useGobMe"
import { useTramites } from "../../_hooks/useTramites"
import { areaOf, hrefOf, isCurrent, ITEMS_BY_AREA } from "../../_utils/boletinNav"
import { bandeja } from "../../_utils/cases"
import { Icon } from "../boletin"
import { LegacyTools } from "./LegacyTools"

const pad = (n: number) => String(n).padStart(2, "0")

/** «Hora oficial»: client-only, because a clock is the classic hydration mismatch. */
function OfficialClock() {
  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => {
    setNow(new Date())
    const id = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(id)
  }, [])
  return <div className="clock">{now ? `${pad(now.getHours())}:${pad(now.getMinutes())}` : "--:--"}</div>
}

/**
 * The section list. Its items come from boletinNav (only shipped screens), with the two badges the
 * citizen and the officer glance at: what waits on me in Mis trámites, what waits on a decision in
 * Bandeja. At the narrow window it is an icon rail, on a phone the bottom bar (the kit's job).
 */
export function Sumario() {
  const t = useTranslations("boletin.nav")
  const ts = useTranslations("boletin.shell")
  const pathname = usePathname()
  const router = useRouter()
  const { rank, isAdmin } = useGobMe()
  const { toActCount } = useTramites()
  const { cases } = useCases()
  const duty = useServicio()
  const [legacyOpen, setLegacyOpen] = useState(false)

  // A caller deep-linking into an area their post does not reach reads «Acceso reservado» beside the Sede list, never beside that area's items.
  const asked = areaOf(pathname)
  const area = asked === "despacho" && rank < 1 ? "sede" : asked === "administracion" && !isAdmin ? "sede" : asked
  const items = ITEMS_BY_AREA[area]
  const bandejaCount = useMemo(() => bandeja(cases).length, [cases])
  const counts = { tramites: toActCount, bandeja: bandejaCount }
  const kicker = area === "despacho" ? t("despachoKicker") : area === "administracion" ? t("administracionKicker") : t("sedeKicker")

  return (
    <nav className="sum" aria-label={ts("mainNav")}>
      <div className="kick">{kicker}</div>
      {items.map((item) => {
        const count = item.badge ? counts[item.badge] : 0
        const label = t(item.labelKey)
        return (
          <button
            key={item.id}
            type="button"
            className="nv"
            title={label}
            aria-current={isCurrent(item, pathname) ? "page" : undefined}
            onClick={() => router.push(hrefOf(item.slug))}
          >
            <Icon name={item.icon} />
            <span className="lb">{label}</span>
            {count > 0 && <span className="n">{count}</span>}
          </button>
        )
      })}
      {rank >= 1 && (
        <button type="button" className="nv" title={t("legacy")} aria-haspopup="dialog" onClick={() => setLegacyOpen(true)}>
          <Icon name="ext" />
          <span className="lb">{t("legacy")}</span>
        </button>
      )}
      <div className="foot">
        <div className="kick" style={{ padding: 0 }}>
          {ts("officialClock")}
        </div>
        <OfficialClock />
        {duty.data && (
          <div className="mut" style={{ fontSize: 12, marginTop: 6 }}>
            {ts("onDuty", { count: duty.data.count })}
          </div>
        )}
      </div>
      {legacyOpen && <LegacyTools onClose={() => setLegacyOpen(false)} />}
    </nav>
  )
}
