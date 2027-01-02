"use client"

import { ParcelSign } from "./Extras"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { useBoffSession } from "@/services/useBoffSession"

const ROOT = "/smartrotom/misiones"

/** The six sign posts, in the order of the board. En ruta is the root itself. */
const SECTIONS = [
  { href: ROOT, key: "enRuta" },
  { href: `${ROOT}/tablon`, key: "tablon" },
  { href: `${ROOT}/trama`, key: "story" },
  { href: `${ROOT}/mapa`, key: "map" },
  { href: `${ROOT}/archivo`, key: "archivo" },
  { href: `${ROOT}/mazmorra`, key: "mazmorra" },
] as const

/** The staff sign at the rail's foot (SL8, OI-08): only WINGULL2_ADMIN sees it; the page behind it says no to anyone else. */
const STAFF = { href: `${ROOT}/admin`, key: "events" } as const

/** Whether to hang the staff sign. Nothing renders until the session has loaded, so it never flashes for a player. */
function useStaffSign() {
  const { status, isRotomAdmin } = useBoffSession()
  return status === "authenticated" && isRotomAdmin()
}

/** En ruta matches exactly; every other post also lights on its sub-routes. */
const useIsCurrent = () => {
  const pathname = usePathname()
  return (href: string) =>
    href === ROOT ? pathname === ROOT : pathname === href || pathname.startsWith(`${href}/`)
}

/** The rail of sign posts down the left of the board (md and up). */
export function SideRail() {
  const t = useTranslations("misiones.sideRail")
  const isCurrent = useIsCurrent()
  const staff = useStaffSign()

  return (
    <aside className="ms-rail relative z-[3] hidden flex-col gap-3.5 md:flex">
      <div className="px-1 pb-1 pt-1 text-center">
        <p className="font-ms-sign text-lg font-semibold leading-tight text-ms-gold-1 [text-shadow:0_2px_4px_rgba(0,0,0,.7)]">
          {t("brand")}
        </p>
      </div>

      <nav className="flex flex-1 flex-col gap-1" aria-label={t("ariaLabel")}>
        {SECTIONS.map((section) => (
          <Link
            key={section.href}
            href={section.href}
            aria-current={isCurrent(section.href) ? "page" : undefined}
            className="ms-navb"
          >
            {t(`tabs.${section.key}.label`)}
          </Link>
        ))}
        <ParcelSign />
      </nav>

      {staff && (
        <Link
          href={STAFF.href}
          aria-current={isCurrent(STAFF.href) ? "page" : undefined}
          className="ms-navb border-t border-solid border-[#F4E8C8]/20"
        >
          {t(`staff.${STAFF.key}.label`)}
        </Link>
      )}
    </aside>
  )
}

/** The same signs as a strip that scrolls inside itself below md. */
export function MobileRail() {
  const t = useTranslations("misiones.sideRail")
  const isCurrent = useIsCurrent()
  const staff = useStaffSign()

  return (
    <nav
      aria-label={t("ariaLabel")}
      className="ms-rail ms-scroll flex min-w-0 !w-full items-center gap-1.5 overflow-x-auto !px-2.5 !py-2 md:hidden"
    >
      {SECTIONS.map((section) => (
        <Link
          key={section.href}
          href={section.href}
          aria-current={isCurrent(section.href) ? "page" : undefined}
          className="ms-navb !w-auto shrink-0"
        >
          {t(`tabs.${section.key}.short`)}
        </Link>
      ))}
      <ParcelSign />
      {staff && (
        <Link
          href={STAFF.href}
          aria-current={isCurrent(STAFF.href) ? "page" : undefined}
          className="ms-navb !w-auto shrink-0"
        >
          {t(`staff.${STAFF.key}.short`)}
        </Link>
      )}
    </nav>
  )
}
