"use client"

import { useEffect, useMemo, useRef } from "react"
import { useTranslations } from "next-intl"
import { useRotomUsername } from "@/components/smartrotom/behavior/useRotomUuid"
import { useBattleTeams, useBoxGrid, useMons } from "../_hooks/queries"
import { boxDropAttrs, useDragLayer } from "../_hooks/useDrag"
import { usePcSection, useTeamView, type PcSection } from "../_hooks/usePcSection"
import { locId, usePcUi } from "../_stores/pcUiStore"
import type { SmartView } from "../_types/pc.types"
import { boxName, boxTheme } from "../_utils/boxMeta"
import { fillTone, THEME_ACCENT } from "../_utils/boxThemes"
import { ALL_TYPES, POKEMON_PER_BOX } from "../_utils/constants"
import { hasAnyFilter } from "../_utils/filters"
import { SMART_VIEWS } from "../_utils/smartViews"
import { TONE_TEXT, toneOf } from "../_utils/tones"
import { DexGenList } from "./LivingDex"
import { PcMenu } from "./PcMenu"
import { Bar, Button, Icon, toast, TypeBadge, type IconName } from "./ui"

export interface SidebarProps {
  /** locIds the filters dim; `null` when nothing is filtering. */
  dimmed: ReadonlySet<string> | null
  onOpenCommands: () => void
  onOpenHelp: () => void
}

/**
 * The one sidebar: whose PC this is, the sections that exist, the thirty boxes and the
 * bottom menu. At `pcq-999` it keeps only icons and numbered box tiles; at `pcq-699`
 * it lies down as a bar under the stage.
 *
 * There is no drag-to-reorder: the boxes are the game server's own fixed 0..29.
 */
const NAV: Array<{ id: PcSection; icon: IconName; label: string; short?: string }> = [
  { id: "cajas", icon: "boxes", label: "sidebar.boxes" },
  { id: "coleccion", icon: "list", label: "sidebar.collection" },
  { id: "dex", icon: "book", label: "sidebar.livingDex", short: "sidebar.livingDexShort" },
  { id: "equipos", icon: "sword", label: "sidebar.teams" },
]

/** The Colección list: views (built-in and saved), save the current filters, and types. */
function CollectionList({ go }: { go: (s: PcSection) => void }) {
  const t = useTranslations("pc")
  const filters = usePcUi((s) => s.filters)
  const search = usePcUi((s) => s.search)
  const activeView = usePcUi((s) => s.activeView)
  const savedViews = usePcUi((s) => s.savedViews)
  const applyView = usePcUi((s) => s.applyView)
  const saveView = usePcUi((s) => s.saveView)
  const deleteView = usePcUi((s) => s.deleteView)
  const setFilters = usePcUi((s) => s.setFilters)
  const clearFilters = usePcUi((s) => s.clearFilters)

  const filtering = hasAnyFilter(filters, search)

  const saveCurrent = () => {
    const name = window.prompt(t("views.savePrompt"))?.trim()
    if (!name) return
    const view: SmartView = {
      id: `sv-${Date.now()}`,
      name,
      icon: "bookmark",
      tone: "info",
      filters,
      search,
      custom: true,
    }
    saveView(view)
    toast(t("views.saved", { name }), "success")
  }

  const toggleType = (type: string) => {
    const mine = filters.types ?? []
    const next = mine.includes(type) ? mine.filter((x) => x !== type) : [...mine, type]
    setFilters({ ...filters, types: next.length ? next : undefined })
  }

  const row = (on: boolean) =>
    `flex min-w-0 flex-1 flex-none items-center gap-2.5 rounded-[11px] border px-2 py-1.5 text-left text-[0.78125rem] font-semibold pcq-999:w-[3.25rem] pcq-999:flex-none pcq-999:justify-center pcq-999:px-0 pcq-699:h-full pcq-699:flex-none ${
      on ? "border-pc-line-strong bg-pc-accent/[.13] text-pc-fg" : "border-transparent text-pc-fg-muted hover:bg-white/[.04]"
    }`

  return (
    <>
      <div className="flex-none px-3.5 pb-1 pt-1 pcq-999:hidden pcq-699:hidden">
        <span className="text-xs font-semibold text-pc-fg-muted">{t("views.title")}</span>
      </div>
      <div
        role="list"
        aria-label={t("views.title")}
        className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 pb-2 pcq-999:items-center pcq-699:flex-row pcq-699:overflow-x-auto pcq-699:overflow-y-hidden pcq-699:p-1.5"
      >
        <button
          type="button"
          role="listitem"
          title={t("collection.all")}
          aria-label={t("collection.all")}
          aria-current={!filtering ? "true" : undefined}
          onClick={() => {
            clearFilters()
            go("coleccion")
          }}
          className={row(!filtering)}
        >
          <Icon name="boxes" size={15} className="flex-none text-pc-accent" />
          <span className="truncate pcq-999:hidden">{t("collection.all")}</span>
        </button>

        {[...SMART_VIEWS, ...savedViews].map((v) => {
          const on = activeView?.id === v.id
          const label = v.nameKey ? t(v.nameKey) : v.name ?? ""
          return (
            <div key={v.id} role="listitem" className="flex flex-none items-center pcq-999:w-auto">
              <button
                type="button"
                title={label}
                aria-label={label}
                aria-pressed={on}
                onClick={() => {
                  applyView(v)
                  go("coleccion")
                }}
                className={row(on)}
              >
                <Icon name={v.icon as IconName} size={15} className={`flex-none ${TONE_TEXT[toneOf(v.tone)]}`} />
                <span className="truncate pcq-999:hidden">{label}</span>
              </button>
              {v.custom && (
                <Button
                  variant="ghost"
                  size="sm"
                  iconOnly
                  aria-label={t("views.delete", { name: label })}
                  onClick={() => deleteView(v.id)}
                  className="flex-none pcq-999:hidden"
                >
                  <Icon name="x" size={12} />
                </Button>
              )}
            </div>
          )
        })}

        <Button
          variant="neutral"
          size="sm"
          disabled={!filtering || !!activeView}
          title={t("views.save")}
          aria-label={t("views.save")}
          onClick={saveCurrent}
          className="mt-1 flex-none pcq-999:w-[3.25rem] pcq-999:px-0 pcq-699:mt-0"
        >
          <Icon name="bookmark" size={14} />
          <span className="pcq-999:hidden">{t("views.save")}</span>
        </Button>

        <div className="mt-2 flex flex-wrap gap-1 px-1 pcq-999:hidden pcq-699:hidden" role="group" aria-label={t("filters.types")}>
          {ALL_TYPES.map((type) => {
            const on = !!filters.types?.includes(type)
            return (
              <button
                key={type}
                type="button"
                aria-pressed={on}
                onClick={() => toggleType(type)}
                className={`rounded-pc-pill transition-opacity ${on ? "ring-2 ring-pc-accent" : "opacity-70 hover:opacity-100"}`}
              >
                <TypeBadge type={type} size="sm" />
              </button>
            )
          })}
        </div>
      </div>
    </>
  )
}

/** The Equipos list: the saved battle teams; picking one opens its editor. */
function TeamsList() {
  const t = useTranslations("pc")
  const { data } = useBattleTeams()
  const { team, setTeam } = useTeamView()
  const teams = data?.teams ?? []

  return (
    <>
      <div className="flex-none px-3.5 pb-1 pt-1 pcq-999:hidden pcq-699:hidden">
        <span className="text-xs font-semibold text-pc-fg-muted">{t("teams.saved")}</span>
      </div>
      <div
        role="list"
        aria-label={t("teams.saved")}
        className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 pb-2 pcq-999:items-center pcq-699:flex-row pcq-699:overflow-x-auto pcq-699:overflow-y-hidden pcq-699:p-1.5"
      >
        {teams.map((tm, i) => {
          const on = team === i
          const label = tm.name || t("teams.unnamed", { n: i + 1 })
          return (
            <button
              key={tm.id}
              type="button"
              role="listitem"
              title={label}
              aria-label={label}
              aria-current={on ? "true" : undefined}
              onClick={() => setTeam(i)}
              className={`flex flex-none items-center gap-2.5 rounded-[11px] border px-2 py-1.5 text-left text-[0.78125rem] font-semibold pcq-999:w-[3.25rem] pcq-999:justify-center pcq-999:px-0 pcq-699:h-full ${
                on ? "border-pc-line-strong bg-pc-accent/[.13] text-pc-fg" : "border-transparent text-pc-fg-muted hover:bg-white/[.04]"
              }`}
            >
              <span className="flex h-[1.75rem] w-[1.75rem] flex-none items-center justify-center rounded-lg bg-white/[.06] font-pc-mono text-[0.6875rem] font-extrabold">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1 truncate pcq-999:hidden">{label}</span>
              <span className="flex-none font-pc-mono text-[0.6875rem] text-pc-fg-subtle pcq-999:hidden">
                {(tm.pokemon ?? []).filter(Boolean).length}/6
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}

export function Sidebar({ dimmed, onOpenCommands, onOpenHelp }: SidebarProps) {
  const t = useTranslations("pc")
  const username = useRotomUsername()
  const { mons, isLoading } = useMons()
  const boxes = useBoxGrid(mons)
  const { drag } = useDragLayer()
  const { section, go } = usePcSection()

  const activeBox = usePcUi((s) => s.activeBox)
  const setActiveBox = usePcUi((s) => s.setActiveBox)
  const boxMeta = usePcUi((s) => s.boxMeta)

  const listRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    listRef.current?.querySelector('[data-active="1"]')?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [activeBox])

  const matches = useMemo(
    () =>
      dimmed
        ? boxes.map((contents) => contents.filter((m) => m && !dimmed.has(locId(m.loc))).length)
        : null,
    [boxes, dimmed],
  )
  const total = mons.filter((m) => m.loc.kind === "box").length

  return (
    <aside
      aria-label={t("sidebar.aria")}
      className="pc-glass relative z-10 flex w-[15.5rem] flex-none flex-col rounded-none border-y-0 border-l-0 pcq-999:w-[4.75rem] pcq-699:h-[4.25rem] pcq-699:w-full pcq-699:flex-row pcq-699:items-stretch pcq-699:border-x-0 pcq-699:border-b-0 pcq-699:border-t"
    >
      <div className="flex-none px-3.5 pb-2 pt-3.5 pcq-999:hidden">
        <span className="block truncate font-pc-display text-[0.9375rem] font-bold text-pc-fg">
          {t("sidebar.who", { name: username ?? t("sidebar.trainer") })}
        </span>
      </div>

      <nav
        aria-label={t("sidebar.sections")}
        className="flex flex-none flex-col gap-1 px-2 pb-2 pcq-999:pt-2 pcq-699:flex-1 pcq-699:flex-row pcq-699:items-center pcq-699:p-1.5"
      >
        {NAV.map(({ id, icon, label, short }) => {
          const on = id === section || (id === "coleccion" && section === "comparar")
          return (
            <button
              key={id}
              type="button"
              aria-current={on ? "page" : undefined}
              title={t(label)}
              onClick={() => go(id)}
              className={`flex w-full items-center gap-2.5 rounded-pc-sm border px-2.5 py-2 text-left text-[0.8125rem] font-semibold pcq-999:justify-center pcq-999:px-0 pcq-699:w-auto pcq-699:min-w-0 pcq-699:flex-1 pcq-699:flex-col pcq-699:gap-0.5 pcq-699:px-0.5 pcq-699:py-1 ${
                on ? "border-pc-line-strong bg-pc-accent/[.13] text-pc-fg" : "border-transparent text-pc-fg-muted hover:bg-white/[.04]"
              }`}
            >
              <Icon name={icon} size={16} className={on ? "flex-none text-pc-accent" : "flex-none"} />
              <span className="pcq-999:hidden pcq-699:block pcq-699:max-w-full pcq-699:truncate pcq-699:text-[0.6875rem] pcq-699:leading-3">
                <span className={short ? "pcq-699:hidden" : undefined}>{t(label)}</span>
                {short && <span aria-hidden className="hidden pcq-699:inline">{t(short)}</span>}
              </span>
            </button>
          )
        })}
      </nav>

      {/* Phone: no room for a labelled list here, so each section carries its own switcher. */}
      <div className="flex min-h-0 flex-1 flex-col pcq-699:hidden">
        {section === "dex" ? (
          <DexGenList />
        ) : section === "equipos" ? (
          <TeamsList />
        ) : section !== "cajas" ? (
          <CollectionList go={go} />
        ) : (
          <>
            <div className="flex-none px-3.5 pb-1 pt-1 pcq-999:hidden">
              <span className="text-xs font-semibold text-pc-fg-muted">
                {isLoading ? t("sidebar.loading") : t("sidebar.summary", { boxes: boxes.length, count: total })}
              </span>
            </div>

            <div
              ref={listRef}
              role="list"
              aria-label={t("sidebar.boxList")}
              className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 pb-2 pcq-999:items-center pcq-999:pb-7 pcq-999:[mask-image:linear-gradient(to_bottom,#000_calc(100%-1.75rem),transparent)] pcq-699:flex-row pcq-699:overflow-x-auto pcq-699:overflow-y-hidden pcq-699:p-1.5 pcq-699:[mask-image:none]"
            >
              {boxes.map((contents, i) => {
                const count = contents.filter(Boolean).length
                const accent = THEME_ACCENT[boxTheme(boxMeta, i)]
                const active = i === activeBox
                const over = !!drag?.active && drag.over?.append === true && drag.over.box === i
                const match = matches?.[i] ?? null
                const name = boxName(boxMeta, i)

                const tone = over
                  ? "border-pc-green bg-pc-green/[.14]"
                  : active
                    ? "border-pc-line-strong bg-pc-accent/[.13]"
                    : "border-transparent hover:bg-white/[.04]"

                return (
                  <button
                    key={i}
                    type="button"
                    role="listitem"
                    data-active={active ? "1" : "0"}
                    {...boxDropAttrs(i)}
                    onClick={() => setActiveBox(i)}
                    aria-current={active ? "true" : undefined}
                    aria-label={t("sidebar.boxLabel", { name, count, total: POKEMON_PER_BOX })}
                    title={name}
                    className={`flex flex-none items-center gap-2.5 rounded-[11px] border px-2 py-1.5 text-left transition-[background-color,border-color] duration-150 pcq-999:w-[3.25rem] pcq-999:justify-center pcq-999:px-0 pcq-699:h-full ${tone} ${
                      matches && match === 0 ? "opacity-45" : ""
                    }`}
                  >
                    <span
                      className="flex h-[1.75rem] w-[1.75rem] flex-none items-center justify-center rounded-lg font-pc-mono text-[0.6875rem] font-extrabold"
                      style={{
                        background: `linear-gradient(160deg, ${accent}33, ${accent}11)`,
                        border: `1px solid ${accent}55`,
                        color: accent,
                      }}
                    >
                      {i + 1}
                    </span>

                    <span className="min-w-0 flex-1 pcq-999:hidden">
                      <span className={`block truncate text-[0.78125rem] font-semibold ${active ? "text-pc-fg" : "text-pc-fg-muted"}`}>
                        {name}
                      </span>
                      {!isLoading && <Bar pct={(count / POKEMON_PER_BOX) * 100} tone={fillTone(count)} height={4} className="mt-[0.25rem]" />}
                    </span>

                    <span className="flex flex-none items-center gap-1 font-pc-mono text-[0.6875rem] pcq-999:hidden">
                      {match != null && (
                        <span className="rounded-pc-pill bg-pc-accent/[.2] px-1.5 text-pc-accent">{match}</span>
                      )}
                      {!isLoading && <span className="text-pc-fg-subtle">{count}</span>}
                    </span>
                  </button>
                )
              })}
            </div>
          </>
        )}
      </div>

      <div className="flex-none border-t border-pc-line p-2 pcq-699:flex pcq-699:items-center pcq-699:border-l pcq-699:border-t-0 pcq-699:p-1.5">
        <PcMenu onOpenCommands={onOpenCommands} onOpenHelp={onOpenHelp} />
      </div>
    </aside>
  )
}
