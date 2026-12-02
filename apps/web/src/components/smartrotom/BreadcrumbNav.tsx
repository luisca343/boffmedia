"use client"
import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { HomeIcon } from "@boffmedia/ui"
import { cn } from "@/lib/utils"
import { breadcrumbRewrite, breadcrumbSpan } from "@/utils/breadcrumb-rewrite"

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sr-accent"
// Crumbs keep the chrome's display voice: condensed, uppercase, tracked.
const CRUMB = "block truncate font-display font-bold uppercase tracking-[0.08em] text-[0.6875rem] leading-none"

export default function BreadcrumbNav({ className }: { className?: string }) {
  const path = usePathname()
  const t = useTranslations("smartrotom.nav")
  const parts = path.split("/").filter(Boolean)
  // window.location is only readable after mount; start from the non-subdomain form so SSR and
  // the first client render agree.
  const [onSubdomain, setOnSubdomain] = useState(false)
  useEffect(() => {
    setOnSubdomain(window.location.hostname.includes("smartrotom"))
  }, [])

  const crumbs = parts
    .map((_, index) => ({ index, label: breadcrumbRewrite(parts, index) }))
    .filter((c): c is { index: number; label: string } => Boolean(c.label))

  return (
    <nav
      aria-label={t("path")}
      className={cn(
        "min-w-0 hidden sm:flex h-8 items-center px-3 bg-sr-panel-2 border border-sr-line cut cut-edge-slant [--cut:6px] [--cut-line:var(--sr-line)]",
        className,
      )}
    >
      <ol className="flex min-w-0 items-center">
        {crumbs.map(({ index, label }, i) => {
          const current = i === crumbs.length - 1
          const isHome = label === "smartrotom"
          // A crumb can cover more than one segment (a biome id containing a slash), so the
          // target is the crumb's own end, not index + 1 - otherwise the link points at half an id.
          const end = index + breadcrumbSpan(parts, index)
          const url = parts.slice(1, end).join("/")
          const href = onSubdomain ? `/${url}` : `/smartrotom/${url}`
          const content = isHome ? <HomeIcon size={16} strokeWidth={2} aria-hidden="true" /> : label

          return (
            <li key={`breadcrumb-${index}`} className={cn("flex items-center", current ? "min-w-0 shrink" : "shrink-0")}>
              {i > 0 && (
                <span aria-hidden="true" className="mx-1.5 shrink-0 font-display text-lg leading-none text-sr-accent-line">
                  /
                </span>
              )}
              {current ? (
                // Where you are: the one cut, filled chip in the path.
                <span
                  aria-current="page"
                  aria-label={isHome ? t("home") : undefined}
                  title={isHome ? undefined : label}
                  className={cn(CRUMB, "max-w-[16rem] px-2 py-1 cut cut-edge-slant [--cut:5px] border bg-sr-accent-soft border-sr-accent-line [--cut-line:var(--sr-accent-line)] text-sr-accent-bright")}
                >
                  {content}
                </span>
              ) : label !== "entrada" ? (
                <Link
                  href={href}
                  aria-label={isHome ? t("home") : undefined}
                  title={isHome ? undefined : label}
                  className={cn(CRUMB, "max-w-[10rem] px-1 text-sr-txt-muted transition-colors hover:text-sr-accent-bright", FOCUS)}
                >
                  {content}
                </Link>
              ) : (
                <span title={label} className={cn(CRUMB, "max-w-[10rem] px-1 text-sr-txt-dim")}>
                  {label}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
