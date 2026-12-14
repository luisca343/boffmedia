"use client"

import { useEffect, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import { useBoffSession } from "@/services/useBoffSession"
import { intlLocale } from "@boffmedia/ui/locale"
import { useGobMe } from "../../_hooks/useGobMe"
import { ADMIN_ITEMS, areaHref, areaOf, type Area } from "../../_utils/boletinNav"
import { Head, Icon } from "../boletin"
import { BellPanel } from "./BellPanel"

/**
 * Seal, title, edition line, the area switch, the search button and the person. The search button
 * opens the palette the shell hosts (Ctrl K and F10 do the same). The bell opens the Boletín
 * notices panel.
 */
export function Masthead({ onSearch }: { onSearch: () => void }) {
  const t = useTranslations("boletin.shell")
  const ta = useTranslations("boletin.areas")
  const tr = useTranslations("boletin.ranks")
  const locale = useLocale()
  const router = useRouter()
  const pathname = usePathname()
  const { session } = useBoffSession()
  const { rank, isAdmin, username } = useGobMe()
  const [date, setDate] = useState<string | null>(null)

  // Today's date is client-only: server and browser can disagree across midnight or time zones.
  useEffect(() => {
    setDate(new Date().toLocaleDateString(intlLocale(locale), { weekday: "long", day: "numeric", month: "long", year: "numeric" }))
  }, [locale])

  const current = areaOf(pathname)
  // Administración is offered only once it has screens to land on.
  const areas: Area[] = ["sede", ...(rank >= 1 ? (["despacho"] as const) : []), ...(isAdmin && ADMIN_ITEMS.length > 0 ? (["administracion"] as const) : [])]
  const rankLabel = rank >= 3 ? tr("alcalde") : rank === 2 ? tr("inspector") : rank === 1 ? tr("agente") : tr("citizen")
  const name = username ?? session?.user?.username ?? t("noIdentityName")

  return (
    <header className="mast">
      <svg className="seal" width="42" height="42" viewBox="0 0 48 48" fill="none" stroke="#1A1814" aria-hidden="true">
        <circle cx="24" cy="24" r="22.5" strokeWidth="1.5" />
        <circle cx="24" cy="24" r="18" strokeWidth="1" />
        <path d="M13 21 24 13l11 8Z" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M16 23v9M21.3 23v9M26.7 23v9M32 23v9M13 34h22" strokeWidth="1.8" strokeLinecap="square" />
      </svg>
      <div>
        <div className="ttl">{t("title")}</div>
        <div className="ed">{date ? t("edition", { date }) : "\u00A0"}</div>
      </div>
      {areas.length > 1 ? (
        <nav className="areas" aria-label={t("areaNav")}>
          {areas.map((area) => (
            <button key={area} type="button" aria-current={area === current ? "page" : undefined} onClick={() => router.push(areaHref(area))}>
              {ta(area)}
            </button>
          ))}
        </nav>
      ) : (
        <span className="right" />
      )}
      <button type="button" className="srch" onClick={onSearch} aria-label={t("search")} aria-haspopup="dialog">
        <Icon name="search" />
        <span className="tx gb-grow">{t("search")}</span>
        <span className="kb mono" style={{ fontSize: 11 }} aria-hidden="true">
          Ctrl K
        </span>
      </button>
      <BellPanel />
      <div className="me">
        <Head name={username} size={32} />
        <span className="who2">
          <span className="gb-b">{name}</span>
          <span className="mono mut" style={{ fontSize: 11 }}>
            {rankLabel}
          </span>
        </span>
      </div>
    </header>
  )
}
