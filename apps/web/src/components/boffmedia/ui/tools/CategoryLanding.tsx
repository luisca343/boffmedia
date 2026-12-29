"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { CAPTION, Icon, Button, Chip, Empty, SearchInput, ToolIcon, cn } from "@boffmedia/ui"
import { GameLogo } from "./GameLogo"
import { ToolGrid } from "./ToolGrid"
import { ToolSubsection } from "./ToolSubsection"
import { TxSection } from "./TxSection"
import { ArtImage } from "./ArtImage"
import { Bleed } from "./ToolShell"
import { buildCategory, hueStyle, type CategoryData, type ExtLinkData } from "./tools-data"
import { useToolAccessView } from "./ToolAccessProvider"
import { filterTools } from "./tool-search"

// ── full-bleed game banner (real key-art image) ──────────────────────────────
/** `titleAs` lets a host that already has a page heading demote the banner title; default keeps the h1. */
export function GameBanner({ cat, titleAs: Title = "h1" }: { cat: CategoryData; titleAs?: "h1" | "h2" | "h3" }) {
  return (
    <Bleed top className="mb-10">
      <div style={hueStyle(cat.hueColor)} className="relative flex min-h-[23.75rem] flex-col items-stretch overflow-hidden md:min-h-[28.75rem]">
        <div className="absolute inset-0 z-local-0 bg-base-2">
          <ArtImage src={cat.banner.image} alt="" priority sizes="100vw" />
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-local-1 scanlines" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-local-1 [background:linear-gradient(to_top,var(--bg)_0%,color-mix(in_srgb,var(--bg)_62%,transparent)_40%,transparent_78%),linear-gradient(102deg,color-mix(in_srgb,var(--bg)_82%,transparent)_4%,color-mix(in_srgb,var(--bg)_20%,transparent)_46%,transparent_66%),radial-gradient(120%_120%_at_92%_8%,color-mix(in_srgb,var(--ghue)_16%,transparent),transparent_52%)]"
        />
        <div className="relative z-local-2 flex flex-1 items-end gap-[1.625rem] px-[var(--pad-x,22px)] pb-[1.875rem] pt-[2.125rem]">
          <GameLogo label={cat.logoLabel} hueColor={cat.hueColor} size="lg" imageSrc={cat.iconImg} bare className="max-sm:hidden" />
          <div className="min-w-0">
            {/* `prefix` + `highlight` are one sentence, not a label and a title —
                "Herramientas de" + "Pokémon". They live in the same h1 so the
                heading is a whole phrase for search and screen readers; the
                accent-outline `em` carries the emphasis the kicker used to. */}
            <Title className="text-[clamp(2.5rem,5.4vw,5.125rem)] leading-[0.9]">
              {cat.banner.prefix} <em>{cat.banner.highlight}</em>
            </Title>
            <p className="mt-[0.625rem] max-w-[66ch] text-18 leading-[1.5] text-txt-muted">{cat.banner.subtitle}</p>
          </div>
        </div>
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 z-local-3 h-[3px] [background:linear-gradient(90deg,var(--ghue)_0%,color-mix(in_srgb,var(--ghue)_30%,transparent)_46%,transparent_78%)]" />
      </div>
    </Bleed>
  )
}

// ── featured tool with real art ──────────────────────────────────────────────
export function FeaturedTool({ cat }: { cat: CategoryData }) {
  const tCat = useTranslations("toolsUi.category")
  const f = cat.featuredTool
  if (!f) return null
  const art = f.heroImage || f.landingArtSrc
  return (
    <div
      style={hueStyle(cat.hueColor)}
      className="group relative mb-[2.125rem] grid grid-cols-1 border border-solid bg-panel md:grid-cols-[0.82fr_1.18fr] border-[color-mix(in_srgb,var(--ghue)_32%,var(--line))] [--cut-line:color-mix(in_srgb,var(--ghue)_32%,var(--line))] [background:radial-gradient(130%_150%_at_100%_0%,color-mix(in_srgb,var(--ghue)_13%,transparent),transparent_52%),var(--panel)] cut-corner cut-corner-edge corner-16 transition-[border-color,box-shadow] duration-300 hover:border-[color-mix(in_srgb,var(--ghue)_52%,var(--line))] hover:[--cut-line:color-mix(in_srgb,var(--ghue)_52%,var(--line))] hover:shadow-[0_22px_54px_rgba(0,0,0,0.32)]"
    >
      <span aria-hidden="true" className="absolute inset-x-0 top-0 z-local-3 h-[3px] [background:linear-gradient(90deg,var(--ghue)_0%,color-mix(in_srgb,var(--ghue)_40%,transparent)_42%,transparent_72%)]" />
      <span className={cn(CAPTION, "absolute left-0 top-0 z-local-4 inline-flex items-center gap-[0.4375rem] whitespace-nowrap py-2 pl-[0.875rem] pr-[1.125rem] text-[var(--bg)] bg-[var(--ghue)] cut-slant-r slant-12")}>
        <Icon name="star" size={13} />
        {f.isNew ? tCat("featuredNew") : tCat("featured")}
      </span>

      <div className="relative min-h-[13.75rem] border-b border-solid bg-base-2 md:min-h-[18.75rem] md:border-b-0 md:border-r border-[color-mix(in_srgb,var(--ghue)_28%,var(--line))]">
        <ArtImage src={art} alt="" sizes="(min-width: 768px) 40vw, 100vw" />
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-local-2 hidden md:block [background:linear-gradient(to_right,transparent_52%,color-mix(in_srgb,var(--panel)_55%,transparent)_88%,var(--panel))]" />
      </div>

      <div className="flex flex-col px-[2.375rem] pb-8 pt-[2.125rem]">
        <ToolIcon
          name={f.icon}
          src={f.iconSrc}
          size={32}
          className="mb-3 flex-none text-[var(--ghue)]"
        />
        <h3 className="mb-[0.875rem] text-[clamp(1.875rem,3.2vw,3rem)] leading-[0.98]">{f.title}</h3>
        <p className="max-w-[50ch] text-16 leading-[1.55] text-txt-muted">{f.desc}</p>
        <div className="my-[1.25rem] mb-[1.625rem] flex flex-wrap gap-2">
          {f.features.map((x) => (
            <Chip key={x}>{x}</Chip>
          ))}
        </div>
        <div className="mt-auto flex flex-wrap gap-3">
          <Button variant="pri" iconRight="arrow" href={f.href}>
            {tCat("openTool")}
          </Button>
        </div>
      </div>
    </div>
  )
}

// ── external links ───────────────────────────────────────────────────────────
function extDomain(href: string) {
  try {
    return new URL(href).hostname.replace(/^www\./, "")
  } catch {
    return null
  }
}

export function ExtLinks({ items }: { items: ExtLinkData[] }) {
  const tCat = useTranslations("toolsUi.category")
  if (!items.length) return null
  return (
    <div className="grid grid-cols-1 gap-[0.875rem] sm:grid-cols-[repeat(auto-fill,minmax(15rem,1fr))]">
      {items.map((item) => {
        const domain = extDomain(item.href) ?? tCat("externalFallbackDomain")
        return (
          <a
            key={item.href}
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={tCat("externalAria", { title: item.title, domain })}
            className="group/ext focus-ring relative flex flex-col gap-[0.6875rem] border border-dashed border-line-2 bg-panel px-4 pb-[0.8125rem] pt-[0.875rem] no-underline transition-[border-color,background,transform] duration-fast ease-std hover:-translate-y-[2px] hover:border-[color-mix(in_srgb,var(--info)_55%,var(--line-2))] hover:bg-panel-2 cut-corner corner-16 focus-edge"
          >
            {/* The corner accent IS this card's chamfer stroke — a filled
                triangle whose hypotenuse lies on the cut, so no `cut-corner-edge`
                here or the corner reads as a double line. */}
            <span aria-hidden="true" className="absolute right-0 top-0 h-4 w-4 [background:color-mix(in_srgb,var(--info)_30%,var(--panel))] [clip-path:polygon(0_0,100%_100%,0_100%)] transition-colors group-hover/ext:[background:color-mix(in_srgb,var(--info)_60%,var(--panel))]" />
            <span className="flex items-center gap-2">
              <span className={cn(CAPTION, "border border-solid px-[0.4375rem] py-1 text-info border-info/40 bg-info-soft")}>
                {tCat("externalTag")}
              </span>
              <span className="ml-auto mr-2 text-txt-dim transition-transform duration-200 group-hover/ext:-translate-y-0.5 group-hover/ext:translate-x-0.5 group-hover/ext:text-[var(--info)]">
                <Icon name="external" size={15} />
              </span>
            </span>
            <span className="min-w-0">
              <b className="block font-display text-16 font-bold uppercase leading-[1.1] tracking-text text-txt">{item.title}</b>
              {item.desc && <span className="mt-1 block text-13 leading-[1.45] text-txt-muted">{item.desc}</span>}
            </span>
            <span className="mt-auto flex items-center gap-[0.375rem] overflow-hidden text-ellipsis whitespace-nowrap border-t border-dashed border-line pt-[0.625rem] font-mono text-11 tracking-display text-txt-dim">
              <Icon name="globe" size={12} />
              {domain}
            </span>
          </a>
        )
      })}
    </div>
  )
}

/** Game/category landing page body — renders inside the ToolShell. */
export function CategoryLanding({ slug }: { slug: string }) {
  const t = useTranslations()
  const tCat = useTranslations("toolsUi.category")
  const tHub = useTranslations("toolsUi.hub")
  const tTournaments = useTranslations("torneos.listing")
  const view = useToolAccessView()
  const cat = React.useMemo(() => buildCategory(slug, t, view), [slug, t, view])
  const [q, setQ] = React.useState("")
  if (!cat) return null

  // The featured tool is part of the domain's catalogue, so it is searchable too.
  const searchable = cat.featuredTool ? [cat.featuredTool, ...cat.otherTools] : cat.otherTools
  const results = q.trim() ? filterTools(searchable, q) : null

  return (
    <div data-ds="boffmedia">
      <GameBanner cat={cat} />
      <div className="mt-1">
        <div className="mb-[1.625rem] max-w-[38.75rem]">
          <SearchInput value={q} onChange={setQ} placeholder={tHub("searchPlaceholder")} aria-label={tHub("searchAria")} />
        </div>
        {results ? (
          results.length === 0 ? (
            <Empty icon="search" title={tHub("noResults")} description={tHub("noResultsFor", { query: q.trim() })}>
              <Button variant="pri" size="sm" onClick={() => setQ("")}>
                {tHub("clearSearch")}
              </Button>
            </Empty>
          ) : (
            <TxSection title={tHub("results")} count={tHub("matches", { count: results.length })}>
              <ToolGrid tools={results} />
            </TxSection>
          )
        ) : (
          <>
        {slug === "pokemon" && (
          <div className="mb-6 flex flex-wrap gap-2">
            <Button icon="trophy" href="/torneos?mode=vgc">{tTournaments("compete")}</Button>
            <Button href="/pokemon/vgc">{tTournaments("tools")}</Button>
          </div>
        )}
        <FeaturedTool cat={cat} />
        <TxSection title={tCat("allTools")} count={tHub("toolCount", { count: cat.otherTools.length })}>
          {cat.toolSections.length > 1 ? (
            <div className="space-y-12">
              {cat.toolSections.map((section, index) => (
                <ToolSubsection
                  key={section.key}
                  id={`tool-section-${section.key}`}
                  title={section.title}
                  tools={section.tools}
                  index={index + 1}
                  count={tHub("toolCount", { count: section.tools.length })}
                />
              ))}
            </div>
          ) : (
            <ToolGrid tools={cat.otherTools} />
          )}
        </TxSection>
        {cat.ext.length > 0 && (
          <TxSection
            title={tCat("externalResources")}
            description={
              <>
                <Icon name="external" size={12} />
                {tCat("externalHint")}
              </>
            }
          >
            <ExtLinks items={cat.ext} />
          </TxSection>
        )}
          </>
        )}
      </div>
    </div>
  )
}
