"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { usePendingCount } from "../_hooks/queries"
import { BkIcon, type BkIconName } from "./BkIcon"
import { COUNT_RED, FOCUS } from "./classes"
import { sectionOf, useSections, type BkSection } from "./TopBar"

const ICONS: Record<BkSection, BkIconName> = { catalogo: "grid", ambientes: "home", ediciones: "star", recogida: "box" }

/** Under 760 wide the sections live here (the same ones as the top bar), with icons and the count of pieces waiting (RF-01). */
export function BottomBar({ hidden = false }: { hidden?: boolean }) {
  const t = useTranslations("bidkea.shell.nav")
  const section = sectionOf(usePathname())
  const pending = usePendingCount()
  const sections = useSections()
  return (
    <nav
      aria-label={t("label")}
      className={`hidden flex-none border-t-2 border-bk-ink bg-bk-paper ${hidden ? "" : "bkq-narrow:flex"}`}
    >
      {sections.map((item) => (
        <Link
          key={item.id}
          href={item.href}
          aria-current={section === item.id ? "page" : undefined}
          className={`relative flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-bold aria-[current=page]:bg-bk-ink aria-[current=page]:text-bk-paper ${FOCUS}`}
        >
          <BkIcon name={ICONS[item.id]} />
          {t(item.id)}
          {item.id === "recogida" && pending > 0 ? (
            <>
              <span className={`${COUNT_RED} absolute left-[calc(50%+6px)] top-1.5`} aria-hidden="true">
                {pending}
              </span>
              <span className="bk-vh">{t("pending", { count: pending })}</span>
            </>
          ) : null}
        </Link>
      ))}
    </nav>
  )
}
