"use client"

import { ASSET, staticAsset } from '@/lib/assets';
import * as React from "react"
import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon, IconButton } from "@boffmedia/ui"
import { NavDropdown } from "./NavDropdown"
import { LangSwitcher } from "./LangSwitcher"
import { NotifBell } from "./NotifBell"
import { MobileNav } from "./MobileNav"
import { AccountNav } from "./AccountNav"
import { PRIMARY_NAV, buildToolsSections, buildComunidadSections, isNavEntryActive } from "./nav-data"
import { useToolAccessView } from "@/components/boffmedia/ui/tools/ToolAccessProvider"
import { ChangelogLink } from "./ChangelogLink"

function useTheme() {
  const [theme, setTheme] = React.useState<"dark" | "light">("dark")
  React.useEffect(() => {
    const current = (document.documentElement.dataset.theme as "dark" | "light") || "dark"
    setTheme(current)
  }, [])
  const toggle = React.useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark"
      const root = document.documentElement
      root.classList.add("theme-switching")
      root.dataset.theme = next
      try { localStorage.setItem("theme", next) } catch { /* noop */ }
      window.setTimeout(() => root.classList.remove("theme-switching"), 260)
      return next
    })
  }, [])
  return { theme, toggle }
}

export function Navbar() {
  const pathname = usePathname() || "/"
  const { theme, toggle } = useTheme()
  const t = useTranslations()
  const tNav = useTranslations("nav.v3")
  const view = useToolAccessView()
  const toolsSections = React.useMemo(() => buildToolsSections(t, view), [t, view])
  const comunidadSections = React.useMemo(() => buildComunidadSections(t, view), [t, view])

  return (
    <nav className="sticky top-0 z-nav flex h-[var(--nav-h)] items-center gap-4 border-b border-line bg-base px-5 transition-[background,border-color] duration-med min-[640px]:px-10 min-[1120px]:gap-7">
      <Link
        href="/"
        className="mr-0 flex shrink-0 min-[900px]:mr-2 items-center gap-[0.6875rem] font-display text-22 font-extrabold italic uppercase leading-none text-txt no-underline focus-ring min-[1120px]:mr-[0.875rem]"
      >
        <Image src={staticAsset(ASSET.boffmedia.brand, 'boff-logo.webp')} alt="" width={27} height={27} className="h-[1.6875rem] w-[1.6875rem] object-contain" />
        <span>Boff<b className="text-accent">media</b></span>
      </Link>

      <div className="hidden h-full items-stretch gap-6 min-[900px]:flex min-[1280px]:gap-[1.625rem]">
        {PRIMARY_NAV.map((n) => {
          const on = isNavEntryActive(n, pathname)
          if (n.menu) {
            return (
              <NavDropdown
                key={n.route}
                label={tNav(n.labelKey)}
                href={n.route}
                current={on}
                exact={pathname === n.route}
                layout={n.menu === "tools" ? "rail" : "columns"}
                sections={n.menu === "tools" ? toolsSections : comunidadSections}
              />
            )
          }
          return (
            <Link
              key={n.route}
              href={n.route}
              aria-current={on ? (pathname === n.route ? "page" : "true") : undefined}
              className={cn(
                "flex items-center gap-1.5 border-y-[3px] border-transparent font-display text-16 font-bold uppercase leading-none tracking-caps no-underline transition-colors duration-fast focus-ring",
                on ? "border-b-accent text-txt" : "text-txt-muted hover:text-txt",
              )}
            >
              {n.icon && <Icon name={n.icon} size={15} className={on ? "text-accent" : "text-txt-dim"} />}
              {tNav(n.labelKey)}
            </Link>
          )
        })}
      </div>

      <div className="ml-auto flex h-full items-center gap-2.5">
        <div className="hidden h-full items-center gap-2.5 min-[1120px]:flex">
          <LangSwitcher />
          <NotifBell />
          <ChangelogLink />
        </div>
        <IconButton name={theme === "dark" ? "sun" : "moon"} aria-label={tNav("theme")} onClick={toggle} />
        <div className="hidden h-10 items-center gap-2 min-[1120px]:inline-flex">
          <AccountNav />
        </div>
        <MobileNav pathname={pathname} />
      </div>
    </nav>
  )
}
