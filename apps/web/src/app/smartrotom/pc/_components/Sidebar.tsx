"use client"

import { useEffect, useMemo, useRef } from "react"
import { useTranslations } from "next-intl"
import { useRotomUsername } from "@/components/smartrotom/behavior/useRotomUuid"
import { useBoxGrid, useMons } from "../_hooks/queries"
import { boxDropAttrs, useDragLayer } from "../_hooks/useDrag"
import { locId, usePcUi } from "../_stores/pcUiStore"
import { boxName, boxTheme } from "../_utils/boxMeta"
import { fillTone, THEME_ACCENT } from "../_utils/boxThemes"
import { POKEMON_PER_BOX } from "../_utils/constants"
import { CollectionProgress } from "./CollectionProgress"
import { PcMenu } from "./PcMenu"
import { Bar, Icon } from "./ui"

export interface SidebarProps {
  /** locIds the filters dim; `null` when nothing is filtering. */
  dimmed: ReadonlySet<string> | null
  onOpenCommands: () => void
  onOpenHelp: () => void
  onOpenLivingDex: () => void
}

/**
 * The one sidebar: whose PC this is, the sections that exist, the thirty boxes and the
 * bottom menu. At `pcq-999` it keeps only icons and numbered box tiles; at `pcq-699`
 * it lies down as a bar under the stage.
 *
 * There is no drag-to-reorder: the boxes are the game server's own fixed 0..29.
 */
export function Sidebar({ dimmed, onOpenCommands, onOpenHelp, onOpenLivingDex }: SidebarProps) {
  const t = useTranslations("pc")
  const username = useRotomUsername()
  const { mons } = useMons()
  const boxes = useBoxGrid(mons)
  const { drag } = useDragLayer()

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
        className="flex-none px-2 pb-2 pcq-999:pt-2 pcq-699:flex pcq-699:items-center pcq-699:p-1.5"
      >
        <button
          type="button"
          aria-current="page"
          title={t("sidebar.boxes")}
          className="flex w-full items-center gap-2.5 rounded-pc-sm border border-pc-line-strong bg-pc-accent/[.13] px-2.5 py-2 text-left text-[0.8125rem] font-semibold text-pc-fg pcq-999:justify-center pcq-999:px-0"
        >
          <Icon name="boxes" size={16} className="flex-none text-pc-accent" />
          <span className="pcq-999:hidden">{t("sidebar.boxes")}</span>
        </button>
      </nav>

      <div className="flex min-h-0 flex-1 flex-col pcq-699:min-w-0">
        <div className="flex-none px-3.5 pb-1 pt-1 pcq-999:hidden">
          <span className="text-[0.6875rem] font-bold uppercase tracking-[.05em] text-pc-fg-subtle">
            {t("sidebar.summary", { boxes: boxes.length, count: total })}
          </span>
        </div>

        <div
          ref={listRef}
          role="list"
          aria-label={t("sidebar.boxList")}
          className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 pb-2 pcq-999:items-center pcq-699:flex-row pcq-699:overflow-x-auto pcq-699:overflow-y-hidden pcq-699:p-1.5"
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
                  <Bar pct={(count / POKEMON_PER_BOX) * 100} tone={fillTone(count)} height={4} className="mt-[0.25rem]" />
                </span>

                <span className="flex flex-none items-center gap-1 font-pc-mono text-[0.6875rem] pcq-999:hidden">
                  {match != null && (
                    <span className="rounded-pc-pill bg-pc-accent/[.2] px-1.5 text-pc-accent">{match}</span>
                  )}
                  <span className="text-pc-fg-subtle">{count}</span>
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex-none pcq-999:hidden pcq-699:hidden">
        <CollectionProgress onOpenLivingDex={onOpenLivingDex} />
      </div>

      <div className="flex-none border-t border-pc-line p-2 pcq-699:flex pcq-699:items-center pcq-699:border-l pcq-699:border-t-0 pcq-699:p-1.5">
        <PcMenu onOpenCommands={onOpenCommands} onOpenHelp={onOpenHelp} />
      </div>
    </aside>
  )
}
