"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon, type IconName } from "./ui"
import { UnreadBadge } from "./Rail"
import { useMe, useRookerUuid } from "../_hooks/queries"
import { signInHere } from "../_hooks/useRequireSignIn"
import { useComposeStore } from "../_stores/composeStore"
import { usePaneStore } from "../_stores/paneStore"

const ROOT = "/smartrotom/rooker"

/**
 * The phone's bottom navigation: five tabs and the floating Trinar. Only `rkq-phone`
 * shows it (the Rail is gone there). A tab is 56px tall with the accent tab marker on
 * its top edge when active; "Perfil" goes to the reader's own page, or to the sign-in
 * for a guest, who has no page.
 */
export function TabBar() {
  const t = useTranslations("rooker")
  const pathname = usePathname()
  const uuid = useRookerUuid()
  const { data: me } = useMe()
  const openOverlay = usePaneStore((s) => s.openOverlay)
  const startNew = useComposeStore((s) => s.startNew)

  const myHref = me?.handle ? `${ROOT}/${me.handle}` : null
  const tabs: { key: string; href: string | null; icon: IconName; label: string; on: boolean }[] = [
    { key: "nido", href: ROOT, icon: "home", label: t("nav.nido"), on: pathname === ROOT },
    { key: "explorar", href: `${ROOT}/buscar`, icon: "compass", label: t("nav.explorar"), on: pathname.startsWith(`${ROOT}/buscar`) },
    {
      key: "avisos",
      href: `${ROOT}/notificaciones`,
      icon: "bell",
      label: t("nav.avisos"),
      on: pathname.startsWith(`${ROOT}/notificaciones`),
    },
    { key: "guardados", href: `${ROOT}/guardados`, icon: "bookmark", label: t("nav.guardados"), on: pathname.startsWith(`${ROOT}/guardados`) },
    { key: "perfil", href: myHref, icon: "user", label: t("nav.perfil"), on: Boolean(myHref) && pathname === myHref },
  ]

  const tab =
    "relative flex min-h-14 flex-col items-center justify-center gap-[0.1875rem] text-[0.6875rem] font-semibold text-rk-fg-muted"

  return (
    <>
      <nav
        aria-label={t("nav.tabBar")}
        className="row-start-2 hidden grid-cols-5 border-t border-rk-line bg-rk-bg rkq-phone:grid"
      >
        {tabs.map((x) => {
          const body = (
            <>
              {x.on && <span aria-hidden className="absolute top-0 h-[3px] w-7 rounded-b-[3px] bg-rk-accent" />}
              <span className="relative">
                <Icon name={x.icon} size={22} stroke={x.on ? 2.4 : 1.9} />
                {x.key === "avisos" && uuid && (
                  <UnreadBadge className="absolute -right-2.5 -top-1.5 !h-[1.0625rem] !min-w-[1.0625rem] !px-1 !text-[0.65625rem]" />
                )}
              </span>
              {x.label}
            </>
          )
          const cls = cn(tab, x.on && "text-rk-fg")
          // A guest has no profile: that tab is the way in.
          return x.href ? (
            <Link key={x.key} href={x.href} aria-current={x.on ? "page" : undefined} className={cls}>
              {body}
            </Link>
          ) : (
            <button key={x.key} type="button" onClick={uuid ? undefined : signInHere} disabled={Boolean(uuid)} className={cls}>
              {body}
            </button>
          )
        })}
      </nav>

      {uuid && (
        <button
          type="button"
          onClick={() => {
            startNew()
            openOverlay("compose")
          }}
          aria-label={t("nav.trinar")}
          className="absolute bottom-[4.5rem] right-4 z-30 hidden h-14 w-14 place-items-center rounded-[1.125rem] bg-rk-accent text-rk-accent-fg shadow-[0_10px_26px_rgb(0_0_0/.4)] transition-[filter] hover:brightness-[.93] rkq-phone:grid"
        >
          <Icon name="feather" size={26} />
        </button>
      )}
    </>
  )
}
