import { Suspense, useMemo, useState, type CSSProperties } from "react"
import {
  Banner,
  Button,
  Empty,
  ErrorState,
  hueColorOf,
  isIconName,
  SearchInput,
  SectionBar,
  Icon,
  Spinner,
  type IconName,
  type ToolCardData,
} from "@boffmedia/ui"
import {
  buildSearchText,
  filterTools,
  getTool,
  getToolHost,
  isToolNew,
  listTools,
  useIsToolAccessible,
  useToolAccessView,
  useToolOnline,
  type ToolDomain,
  type ToolManifest,
} from "@boffmedia/tool-kit"

import { ToolIcon } from "../components/ToolIcon"
import { useT } from "../i18n"
import { TOOL_DOMAIN_META, TOOL_DOMAIN_ORDER } from "../data/toolDomains"
import { useApp } from "../state/app"
import { useToolPack } from "../components/useToolPack"
import { isDesktop } from "../runtime"

// This screen has NO per-tool wiring. It renders whatever the domain packages
// registered, so adding a tool is a manifest entry plus a catalog merge, with
// nothing to change here.

/** Capabilities this host actually provides. A tool declaring something absent
 *  is hidden rather than offered and then failing at click time. `api` is listed
 *  because `tool-host.ts` routes it through the authenticated Rust proxy
 *  (`tool_api.rs`), which is what the MH Wilds tools need to load their data.
 *  `data`, `network` and `assetUrl` are implemented too (see `tool-host.ts`) —
 *  their absence here was a latent bug: any manifest declaring one of them was
 *  silently hidden from the launcher's own listing. */
/** DERIVED from the configured host rather than hand-listed, because the
 *  hand-list was wrong twice: `data`, `network` and `assetUrl` were implemented
 *  and missing from it, and every manifest declaring one was silently dropped
 *  from this listing. A capability exists exactly when `tool-host.ts` put it on
 *  the host object, so ask the object. `tool-host.ts` runs its
 *  `configureToolHost` at import time (see main.tsx), long before this renders. */
const HOST_CAPABILITIES = new Set<string>(Object.keys(getToolHost()))

function supported(tool: ToolManifest): boolean {
  return (tool.requiredCapabilities ?? []).every((c) => HOST_CAPABILITIES.has(c))
}

/** A manifest's `icon` is a plain string on purpose — the registry is
 *  host-agnostic and cannot know this host's icon set. Map it here, falling
 *  back rather than rendering nothing when a package names a glyph the
 *  launcher's `@boffmedia/ui` version does not have yet. */
const ICON_FALLBACK: IconName = "wrench"
function iconOf(tool: ToolManifest): IconName {
  return isIconName(tool.icon) ? tool.icon : ICON_FALLBACK
}

export function Tools() {
  const t = useT("tools")
  const ui = useT("desktopShell")
  const [domain, setDomain] = useState<string>("all")
  const [recent] = useState<string[]>(() => {
    try {
      const ids = JSON.parse(localStorage.getItem("app:recentTools") ?? "[]")
      return Array.isArray(ids) ? ids : []
    } catch {
      return []
    }
  })
  const tRoot = useT()
  const { go } = useApp()
  const [query, setQuery] = useState("")

  // Listing only — the API refuses an unauthorised call whether or not the tile
  // was drawn. What this buys is a grid that does not advertise a door this
  // account cannot open. An offline restore carries no roles, so a role-gated
  // tool stays hidden until a live session says otherwise.
  const { roles, access } = useToolAccessView()

  // The registry is populated by the import-time side effect in `tool-host.ts`'s
  // sibling registration (see main.tsx) — reading it in a memo keeps the sort
  // out of every render.
  const tools = useMemo(() => listTools({ roles, access }).filter(supported), [roles, access])

  // The manifest carries message KEYS; the cards want display text. Resolving
  // once here is also what makes the search work on what the player can see
  // rather than on key names.
  const cards = useMemo(() => {
    const byDomain = new Map<ToolDomain, ToolCardData[]>()
    for (const tool of tools) {
      const meta = TOOL_DOMAIN_META[tool.domain]
      const card: ToolCardData = {
        key: tool.id,
        title: tRoot(tool.titleKey),
        desc: tRoot(tool.descriptionKey),
        cat: tool.categoryKey ? tRoot(tool.categoryKey) : undefined,
        icon: iconOf(tool),
        iconSrc: tool.iconSrc,
        isNew: isToolNew(tool),
        hueColor: hueColorOf(meta.hue),
      }
      const bucket = byDomain.get(tool.domain)
      if (bucket) bucket.push(card)
      else byDomain.set(tool.domain, [card])
    }
    return byDomain
  }, [tools, tRoot])

  // The same matcher the web hub runs (kit `filterTools`), over the same kind
  // of haystack: title, description, domain name, route words and keywords.
  // Built from what the player can read, so a Spanish page searches Spanish.
  const searchable = useMemo(
    () =>
      tools.map((tool) => {
        const meta = TOOL_DOMAIN_META[tool.domain]
        return {
          key: tool.id,
          search: buildSearchText({
            title: tRoot(tool.titleKey),
            desc: tRoot(tool.descriptionKey),
            gameName: tRoot(meta.nameKey),
            gameShort: meta.logoLabel,
            gameSlug: tool.domain,
            href: tool.route ?? "",
            keywords: tool.keywords,
          }),
        }
      }),
    [tools, tRoot],
  )

  const groups = useMemo(
    () =>
      TOOL_DOMAIN_ORDER.filter((d) => cards.has(d)).map((domain) => ({
        domain,
        meta: TOOL_DOMAIN_META[domain],
        tools: cards.get(domain) ?? [],
      })),
    [cards],
  )

  const results = useMemo(() => {
    if (!query.trim()) return null
    const byId = new Map([...cards.values()].flat().map((c) => [c.key, c] as const))
    return filterTools(searchable, query)
      .map((hit) => byId.get(hit.key))
      .filter((c): c is ToolCardData => c !== undefined)
  }, [query, cards, searchable])

  const open = (card: ToolCardData) => go("tool", undefined, { toolId: card.key })
  const art: Record<ToolDomain, string> = {
    pokemon: new URL("../assets/tool-banners/pokemon.webp", import.meta.url).href,
    mhwilds: new URL("../assets/tool-banners/monster-hunter-wilds.webp", import.meta.url).href,
    minecraft: new URL("../assets/tool-banners/minecraft.webp", import.meta.url).href,
    hytale: new URL("../assets/tool-banners/hytale.webp", import.meta.url).href,
    misc: new URL("../assets/tool-banners/utilities.svg", import.meta.url).href,
  }
  const tile = (card: ToolCardData) => (
    <button
      key={card.key}
      title={card.title + " · " + card.desc}
      className="flex min-w-0 items-center gap-3 px-3 py-2 text-left hover:bg-panel-2"
      onClick={() => open(card)}
    >
      <span className="tool-icon" style={{ color: card.hueColor }}>
        <ToolIcon id={card.key} icon={card.icon ?? ICON_FALLBACK} src={card.iconSrc} />
      </span>
      <span className="min-w-0">
        <b className="pack-name block text-15">{card.title}</b>
        <span className="block truncate text-13 text-txt-muted">{card.desc}</span>
      </span>
    </button>
  )
  const recentCards = recent
    .map((id) => [...cards.values()].flat().find((c) => c.key === id))
    .filter((c): c is ToolCardData => !!c)
  const filtered = results?.filter((c) => domain === "all" || cards.get(domain as ToolDomain)?.includes(c))
  return (
    <div className="scroll h-full px-6 pb-8 wlg:px-8">
      <div className="sticky top-0 z-strip flex items-center gap-5 border-b border-line bg-base py-5">
        <div className="w-[212px] shrink-0">
          <SearchInput value={query} onChange={setQuery} placeholder={t("search")} />
        </div>
        <div className="scroll-x flex h-9 text-14">
          <button className="section-tab" aria-pressed={domain === "all"} onClick={() => setDomain("all")}>
            {ui("all")}
          </button>
          {groups.map((g) => (
            <button
              className="section-tab"
              key={g.domain}
              aria-pressed={domain === g.domain}
              onClick={() => setDomain(g.domain)}
            >
              {tRoot(g.meta.nameKey)}
            </button>
          ))}
        </div>
      </div>
      {!tools.length ? (
        <p>{t("empty")}</p>
      ) : filtered ? (
        filtered.length ? (
          <div className="tool-grid mt-4">{filtered.map(tile)}</div>
        ) : (
          <Empty icon="search" title={t("noResults")} description={t("noResultsFor", { query })} />
        )
      ) : (
        <>
          {domain === "all" && !!recentCards.length && (
            <div className="grid grid-cols-3 border-b border-line py-2 wsm:grid-cols-2">
              {recentCards.slice(0, 6).map(tile)}
            </div>
          )}
          <div className="mt-5 flex flex-col gap-3">
            {groups
              .filter((g) => domain === "all" || domain === g.domain)
              .map((g) => (
                <section key={g.domain} className="tool-group">
                  <div className="tool-banner">
                    <img loading="lazy" src={art[g.domain]} alt="" />
                    <h2 className="h-x">{tRoot(g.meta.nameKey)}</h2>
                  </div>
                  <div className="tool-grid">{g.tools.map(tile)}</div>
                </section>
              ))}
          </div>
        </>
      )}
    </div>
  )
}

/** One tool, full-screen. The manifest component is lazy, so three.js and the
 *  block registries only load once a tool is actually opened — the launcher's
 *  startup cost is unchanged by the Tools section existing. */
export function ToolView() {
  const t = useT("tools")
  const tRoot = useT()
  const { selectedToolId, go } = useApp()
  const online = useToolOnline()
  const tool = selectedToolId ? getTool(selectedToolId) : undefined
  const accessible = useIsToolAccessible(selectedToolId ?? "")

  // Only a desktop host with a manifest that opts in ever prefetches anything
  // — dev:renderer reaches the loose tree through the Vite proxy, and the web
  // host ignores `dataPack` entirely. The hook is purely a side effect: the
  // tool below mounts unconditionally, whatever the pack's state is (RF4,
  // seamless revision 2026-09-02 — no gate, no button, nothing shown here).
  const packId = isDesktop() ? tool?.dataPack?.id : undefined
  useToolPack(packId)

  if (!tool) {
    return (
      <div className="p-6">
        <p className="text-sm text-txt-muted">{t("notFound")}</p>
        <button onClick={() => go("tools")} className="mt-3 text-sm text-accent hover:underline">
          {t("back")}
        </button>
      </div>
    )
  }

  // An admin switch can flip while the tool is open. Say so inside the normal
  // layout, with a way back, rather than closing it under the player's hands.
  if (!accessible) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <SectionBar bordered label={t("back")} onBack={() => go("tools")} title={tRoot(tool.titleKey)} />
        <div className="p-6">
          <ErrorState size="panel" title={t("unavailableTitle")} description={t("unavailableBody")}>
            <Button size="sm" variant="ghost" icon="arrowLeft" onClick={() => go("tools")}>
              {t("back")}
            </Button>
          </ErrorState>
        </div>
      </div>
    )
  }

  const Component = tool.component

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-11 shrink-0 items-center gap-4 border-b border-line px-6">
        <button
          className="flex items-center gap-2 text-13 text-txt-muted hover:text-txt"
          onClick={() => go("tools")}
        >
          <Icon name="arrowLeft" size={14} />
          {t("back")}
        </button>
        <strong className="font-display uppercase">{tRoot(tool.titleKey)}</strong>
      </div>
      {/* Said HERE and only for tools that need the server, which is why it is
          not the shell's `OfflineNotice`: that one is about the pack library
          and is deliberately suppressed outside Play. A tool with no `api`
          capability (the schematic pair, PMD Sky) is unaffected by an outage
          and must not be told it is broken.

          Above the tool rather than instead of it: whatever the tool already
          has on screen still works, and replacing it with an error would throw
          away state the player can still use. */}
      {!online && (tool.requiredCapabilities ?? []).includes("api") && (
        <Banner tone="warn" icon="alert" title={t("offlineTitle")} className="m-4 mb-0">
          {t("offlineBody")}
        </Banner>
      )}
      {/* The manifest's `layout` decides this, and it is not cosmetic.
          `viewport` tools (the schematic pair) fill a bounded box and scroll
          their own panes, so an auto-scrolling parent would let them size to
          content and produce a second, outer scrollbar. `document` tools grow
          with their content and need US to scroll them — this container used to
          be unconditionally `overflow-hidden`, which clipped them dead: the MH
          Wilds tools could not scroll at all.

          `--tool-vh` / `--tool-sticky-top` are this host's half of the deal (see
          MhBar). The scrollport starts below the 40px titlebar and the bordered
          SectionBar, whose height is read from `SECTION_BAR_H` rather than
          respelled — a bar-height change that misses this silently drifts the
          scrollport. Nothing overlays its top edge, so the sticky offset is 0,
          which is NOT the same number as the chrome height: one variable could
          not serve both. */}
      <div
        style={
          {
            "--tool-vh": `calc(100dvh - 2.75rem - 2.75rem - 2rem)`,
            "--tool-sticky-top": "0px",
          } as CSSProperties
        }
        className={`min-h-0 flex-1 ${
          (tool.layout ?? "document") === "viewport" ? "overflow-hidden" : "overflow-y-auto"
        }`}
      >
        {/* Always mounted, whatever the tool's data pack state is — the pack
            is a silent background prefetch (`useToolPack`), never a reason to
            withhold the tool itself. `Suspense` is only for the lazy chunk. */}
        <Suspense
          fallback={
            <div className="flex h-full items-center justify-center">
              <Spinner />
            </div>
          }
        >
          {/* `gutter` tools bring no padding of their own — on the site they get
              it from `ToolShell`, which this host has no counterpart for. The
              clamp is the datakit's (`--dk-pad`), not the site's wider one, so a
              gutter-less tool lines up with the VGC and MH Wilds tools already
              in this window rather than with a full-width web page.

              INSIDE `Suspense` and around the component only: wrapping the
              scrollport instead would pad the offline banner and, for a
              `viewport` tool, shrink the box it is supposed to fill exactly. */}
          {tool.gutter ? (
            <div className="px-[clamp(0.875rem,2vw,2rem)] pb-10">
              <Component />
            </div>
          ) : (
            <Component />
          )}
        </Suspense>
      </div>
    </div>
  )
}
