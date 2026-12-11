"use client"
import { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { HomeIcon } from "@boffmedia/ui"
import { cn } from "@/lib/utils"
import { ASSET, staticAsset } from "@/lib/assets"
import { breadcrumbRewrite, breadcrumbSpan } from "@/utils/breadcrumb-rewrite"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { cleanSegment, useCrumbLabelLookup } from "@/components/smartrotom/behavior/crumbLabels"
import { useGetAppsForPlayer } from "@/hooks/apps/useGetAppsForPlayer"
import { SR_FOCUS_RING } from "@/components/smartrotom/ui/focus"

const FOCUS = SR_FOCUS_RING
// Crumbs keep the chrome's display voice: condensed, uppercase, tracked.
const CRUMB = "block truncate font-display font-bold uppercase tracking-[0.08em] text-[0.6875rem] leading-none"

/**
 * The path, in the chrome's slanted box, which fills the bar between the controls
 * (owner's call: a content-sized box left too much empty bar). The app crumb carries the
 * app's small icon and its display name from the player's dock ("Furret Today", not
 * "furrettoday").
 */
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

  // The bar mounts once per session, so this is one request.
  const uuid = useRotomUuid()
  const { apps } = useGetAppsForPlayer(uuid!)
  const [iconFailed, setIconFailed] = useState<string | null>(null)
  // Page and item names the app published (Hábitats, Matorral…); raw segments otherwise.
  const crumbLabel = useCrumbLabelLookup()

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
          // The first segment after the home is the app itself.
          const isApp = i === 1
          const slug = parts[index]
          // A crumb can cover more than one segment (a biome id containing a slash), so the
          // target is the crumb's own end, not index + 1 - otherwise the link points at half an id.
          const end = index + breadcrumbSpan(parts, index)
          const url = parts.slice(1, end).join("/")
          const href = onSubdomain ? `/${url}` : `/smartrotom/${url}`
          // Only listed apps have an icon in img/apps; any other first segment (tiempo, styles…)
          // would request a .webp that does not exist and 404 through the image optimiser.
          const app = isApp ? apps.find((a) => a.url === slug) : undefined
          const text = app?.name ?? crumbLabel(label) ?? cleanSegment(label)
          const content = isHome ? (
            <HomeIcon size={16} strokeWidth={2} aria-hidden="true" />
          ) : app && iconFailed !== slug ? (
            <span className="flex min-w-0 items-center gap-1.5">
              <Image
                src={staticAsset(ASSET.smartrotom.img, "apps", `${slug}.webp`)}
                alt=""
                width={32}
                height={32}
                className="size-4 shrink-0 object-contain"
                onError={() => setIconFailed(slug)}
              />
              <span className="truncate">{text}</span>
            </span>
          ) : (
            text
          )

          return (
            <li key={`breadcrumb-${index}`} className={cn("flex items-center", current ? "min-w-0 shrink" : "shrink-0")}>
              {i > 0 && (
                <span aria-hidden="true" className="mx-1.5 shrink-0 font-display text-lg leading-none text-sr-accent-line">
                  /
                </span>
              )}
              {current ? (
                // Where you are: orange text on a soft orange tint with the slanted cut, but
                // no border and no full-height box. The bordered chip shouted; the
                // underline alone disappeared. The orange is what says "you are here".
                <span
                  aria-current="page"
                  aria-label={isHome ? t("home") : undefined}
                  title={isHome ? undefined : text}
                  className={cn(CRUMB, "max-w-[16rem] px-2 py-[0.3rem] cut [--cut:4px] bg-sr-accent-soft text-sr-accent-bright")}
                >
                  {content}
                </span>
              ) : label !== "entrada" ? (
                <Link
                  href={href}
                  aria-label={isHome ? t("home") : undefined}
                  title={isHome ? undefined : text}
                  className={cn(CRUMB, "max-w-[10rem] px-1 text-sr-txt-muted transition-colors hover:text-sr-accent-bright", FOCUS)}
                >
                  {content}
                </Link>
              ) : (
                <span title={text} className={cn(CRUMB, "max-w-[10rem] px-1 text-sr-txt-dim")}>
                  {text}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
