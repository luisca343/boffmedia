"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon, Button } from "@boffmedia/ui"
import { TvCP } from "../TvCP"
import { CTA_MONO, CTA_ROW, GLARE, HUD_FRAME, HudSweep, PRI_GLOW } from "../landing-shared"
import { TV3_CATALOG_GROUPS, tv3ToolCount } from "../landing-data"
import { buildHubGames, type HubGame, type ToolCardData } from "@/components/boffmedia/ui/tools/tools-data"
import { useToolAccessView } from "@/components/boffmedia/ui/tools/ToolAccessProvider"

/** Tools shown per panel before the "ver las N" link takes over. */
const LIST_CAP = 5

type Group = (typeof TV3_CATALOG_GROUPS)[number]

interface CatalogGroup {
  id: Group["id"]
  name: string
  href: string
  tools: ToolCardData[]
  headline: ToolCardData
}

/** One catalogue panel: category, its headline tool, and the rest as a short list. */
function CategoryPanel({ group, ordinal }: { group: CatalogGroup; ordinal: number }) {
  const t = useTranslations("boffmedia.landing.tools")
  const rest = group.tools.filter((tool) => tool !== group.headline).slice(0, LIST_CAP)
  const more = group.tools.length > 1 + rest.length
  return (
    <article
      data-glare
      className={cn(
        "relative flex min-w-0 flex-col border border-solid border-line bg-panel text-txt cut-corner cut-corner-edge [--cut-line:var(--line-2)]",
        GLARE,
        HUD_FRAME,
      )}
    >
      <HudSweep />
      <header className="flex items-start justify-between gap-4 px-5 pb-4 pt-5">
        <div className="min-w-0">
          <p className="m-0 font-mono text-10 font-semibold uppercase leading-none tracking-caps text-txt-muted">
            {t("groupCount", { count: group.tools.length })}
          </p>
          <h3 className="m-0 mt-2.5 font-display text-[clamp(22px,2.2vw,28px)] font-extrabold uppercase italic leading-[0.95] tracking-text text-txt">
            <Link href={group.href} className="text-inherit no-underline hover:text-[rgba(var(--zr),var(--zg),var(--zb),1)] focus-edge">
              {group.name}
            </Link>
          </h3>
        </div>
        <span
          aria-hidden="true"
          className="flex-none font-display text-[clamp(40px,4vw,56px)] font-extrabold italic leading-[0.8] text-transparent [-webkit-text-stroke:1.2px_var(--line-2)]"
        >
          {String(ordinal).padStart(2, "0")}
        </span>
      </header>

      <Link
        href={group.headline.href}
        className="group/hl relative mx-5 mb-4 flex flex-col gap-2 border border-solid border-line bg-base-2 px-4 py-4 no-underline transition-[border-color,box-shadow] duration-[200ms] hover:border-[rgba(var(--zr),var(--zg),var(--zb),0.6)] hover:shadow-[inset_3px_0_0_rgba(var(--zr),var(--zg),var(--zb),1)] focus-edge cut-tag cut-tag-edge [--cut-tag:10px] [--cut-line:var(--line-2)]"
      >
        <span className="font-mono text-10 font-semibold uppercase leading-none tracking-caps text-[rgba(var(--zr),var(--zg),var(--zb),1)]">
          {t("headline")}
        </span>
        <span className="font-display text-[clamp(24px,2.6vw,34px)] font-extrabold uppercase italic leading-none tracking-text text-txt transition-colors duration-[200ms] group-hover/hl:text-[rgba(var(--zr),var(--zg),var(--zb),1)]">
          {group.headline.title}
        </span>
        <span className="font-body text-14 leading-[1.45] text-txt-muted">{group.headline.desc}</span>
        <span className="mt-1 inline-flex items-center gap-1.5 font-mono text-11 font-semibold uppercase leading-none tracking-display text-txt-muted transition-[color,gap] duration-[140ms] group-hover/hl:gap-2.5 group-hover/hl:text-[rgba(var(--zr),var(--zg),var(--zb),1)]">
          {t("open")}
          <Icon name="arrow" size={14} />
        </span>
      </Link>

      {rest.length > 0 && (
        <ul className="m-0 flex list-none flex-col border-t border-solid border-line p-0">
          {rest.map((tool, ti) => (
            /* phones show two rows per category; the "ver las N" link carries the rest */
            <li key={tool.key} className={cn("border-b border-solid border-line last:border-b-0", ti >= 2 && "max-[820px]:hidden")}>
              <Link
                href={tool.href}
                className="group/row flex min-h-11 items-center gap-4 px-5 py-3 no-underline transition-[background,box-shadow] duration-[160ms] hover:bg-panel-2 hover:shadow-[inset_3px_0_0_rgba(var(--zr),var(--zg),var(--zb),1)] focus-edge"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate font-display text-15 font-bold uppercase leading-none tracking-text text-txt">{tool.title}</span>
                  <span className="truncate font-body text-13 leading-[1.35] text-txt-muted">{tool.desc}</span>
                </span>
                <Icon
                  name="arrow"
                  size={14}
                  aria-hidden="true"
                  className="flex-none text-txt-muted transition-[transform,color] duration-[140ms] group-hover/row:translate-x-0.5 group-hover/row:text-[rgba(var(--zr),var(--zg),var(--zb),1)]"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {(more || rest.length > 2) && (
        <Link
          href={group.href}
          className={cn(!more && "min-[821px]:hidden", "mt-auto inline-flex min-h-11 items-center gap-2 border-t border-solid border-line px-5 font-mono text-11 font-semibold uppercase leading-none tracking-caps text-txt-muted no-underline transition-colors duration-[140ms] hover:text-[rgba(var(--zr),var(--zg),var(--zb),1)] focus-edge")}
        >
          {t("seeAll", { count: group.tools.length })}
          <Icon name="arrow" size={12} aria-hidden="true" />
        </Link>
      )}
    </article>
  )
}

export function TvTools() {
  const t = useTranslations("boffmedia.landing.tools")
  const tRoot = useTranslations()
  const view = useToolAccessView()
  // The hub's own catalogue: the same access-filtered tools the /herramientas page lists.
  const games = React.useMemo(() => buildHubGames(tRoot, view), [tRoot, view])
  const toolCount = React.useMemo(() => tv3ToolCount(view), [view])

  // A group exists only when at least one of its games has a visible tool, so a
  // hidden category leaves no empty panel and no empty cell.
  const groups = React.useMemo<CatalogGroup[]>(() => {
    const out: CatalogGroup[] = []
    for (const group of TV3_CATALOG_GROUPS) {
      const members = group.slugs
        .map((slug) => games.find((g: HubGame) => g.slug === slug))
        .filter((g): g is HubGame => Boolean(g && g.tools.length > 0))
      const tools = members.flatMap((g) => g.tools)
      if (tools.length === 0) continue
      const headline = tools.find((tool) => tool.key === group.lead) ?? tools[0]
      const name = group.id === "otras" ? t("groupOther") : (members[0]?.name ?? "")
      out.push({ id: group.id, name, href: members[0]?.href ?? "/herramientas", tools, headline })
    }
    return out
  }, [games, t])

  const n = groups.length
  const colClass = n >= 3 ? "min-[821px]:grid-cols-3" : n === 2 ? "min-[821px]:grid-cols-2" : "min-[821px]:grid-cols-1"

  return (
    <TvCP
      id="tv-cp3"
      n="03"
      side="l"
      title={t.rich("title", { em: (chunks) => <em>{chunks}</em> })}
      lead={t("lead")}
      stage={
        n > 0 ? (
          <div className={cn("grid items-stretch gap-4 max-[820px]:grid-cols-1", colClass)}>
            {groups.map((group, i) => (
              <CategoryPanel key={group.id} group={group} ordinal={i + 1} />
            ))}
          </div>
        ) : undefined
      }
    >
      <div className={CTA_ROW}>
        <Button variant="pri" iconRight="arrow" href="/herramientas" className={PRI_GLOW}>
          {t("ctaOpen")}
        </Button>
        <span className={CTA_MONO}>{t("utilitiesActive", { count: toolCount })}</span>
      </div>
    </TvCP>
  )
}
