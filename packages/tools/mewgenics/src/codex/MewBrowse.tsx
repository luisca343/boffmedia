"use client"

import * as React from "react"
import { cn, Icon } from "@boffmedia/ui"
import { useToolT, useLocale, MEWGENICS_NS } from "../i18n"
import { MewButton, MewChip, MewField, MewLoading, MewSeg, MewState } from "../mew-kit"
import { MewData } from "../mew-store"
import { mewAmount, mewCatKey, type MewRec } from "../mew-util"
import { MewHeading, MewIconTile, MewMini, MewPaperCard } from "../paper"
import { mewBadges, mewMana, mewName, mewPlain } from "../record-face"
import { CX_SORT, MEW_CODEX_CATS, MEW_HOME, type MewView } from "./codex-config"
import { MewHome } from "./MewHome"
import type { FilterGroup, MewCodexModel } from "./useMewCodex"

const VIEWS: MewView[] = ["cards", "icons", "rows"]
/** Tiles per category in the home's search results. */
const GROUP_CAP = 12

/** The codex: one search over everything, a kind to narrow it, and the list. */
export function MewBrowse({ codex }: { codex: MewCodexModel }) {
  const t = useToolT(MEWGENICS_NS)
  const locale = useLocale()
  const { cat, q, setQ, term, counts, pickCat, searchRef, groups, open, isFav, sel } = codex
  const home = cat === MEW_HOME
  const total = Object.values(counts).reduce((n, v) => n + v, 0)
  const label = home ? t("roster.searchAll") : t("roster.searchPlaceholder", { category: t(mewCatKey(cat, "label")).toLowerCase() })

  return (
    <>
      <MewField
        ref={searchRef}
        value={q}
        onChange={setQ}
        placeholder={label}
        clearLabel={t("roster.clearSearch")}
        shortcut="/"
      />

      <div className="mp-segs mp-scroll" role="group" aria-label={t("chrome.kindsAriaLabel")}>
        {[MEW_HOME, ...MEW_CODEX_CATS].map((c) => (
          <MewSeg
            key={c}
            on={c === cat}
            count={(c === MEW_HOME ? total : counts[c] ?? 0).toLocaleString(locale)}
            zero={!!term && home && c !== MEW_HOME && !counts[c]}
            onClick={() => pickCat(c)}
          >
            {c === MEW_HOME ? t("roster.everything") : t(mewCatKey(c, "label"))}
          </MewSeg>
        ))}
      </div>

      {!home ? (
        <MewList codex={codex} />
      ) : !term ? (
        <MewHome codex={codex} />
      ) : groups.length ? (
        groups.map((g) => (
          <section key={g.cat} className="mp-sec">
            <MewHeading
              title={t(mewCatKey(g.cat, "label"))}
              note={g.hits.length}
              action={g.hits.length > GROUP_CAP && (
                <button type="button" className="mp-lnk" onClick={() => pickCat(g.cat)}>{t("roster.seeAll", { n: g.hits.length })}</button>
              )}
            />
            <div className="mp-grid">
              {g.hits.slice(0, GROUP_CAP).map((r) => (
                <MewIconTile key={r.id} cat={g.cat} rec={r} active={sel?.cat === g.cat && sel.id === r.id} favorite={isFav(g.cat, r)} onOpen={() => open(g.cat, r.id)} />
              ))}
            </div>
          </section>
        ))
      ) : (
        <NoResults codex={codex} />
      )}
    </>
  )
}

function NoResults({ codex }: { codex: MewCodexModel }) {
  const t = useToolT(MEWGENICS_NS)
  return (
    <MewState
      icon="search"
      title={t("roster.emptyTitle")}
      lead={t("roster.emptyLead")}
      action={<MewButton onClick={codex.clearAll}>{t("roster.clearFilters")}</MewButton>}
    />
  )
}

function FilterChips({ group, value, onPick }: { group: FilterGroup; value: string; onPick: (v: string) => void }) {
  const t = useToolT(MEWGENICS_NS)
  return (
    <div className="mp-chips mp-scroll" role="group" aria-label={group.label}>
      <MewChip on={!value} onClick={() => onPick("")}>{t("roster.filterAllOf", { label: group.label })}</MewChip>
      {group.options.map((o) => (
        <MewChip key={o.value} on={value === o.value} glyph={o.glyph} dot={o.glyph ? undefined : o.color} onClick={() => onPick(value === o.value ? "" : o.value)}>
          {o.label}
        </MewChip>
      ))}
    </div>
  )
}

function MewList({ codex }: { codex: MewCodexModel }) {
  const t = useToolT(MEWGENICS_NS)
  const locale = useLocale()
  const { cat, catDef, q, filters, setFilters, clearAll, filterOpts, sort, setSort, view, setView, filtered, shown, canLoadMore, loadMore, abilitiesLoading, numberedHidden, favCount, sel, open, isFav } = codex
  const pick = (key: string) => (v: string) => setFilters({ ...filters, [key]: v })
  const toggle = (key: string) => () => setFilters({ ...filters, [key]: filters[key] === "1" ? "" : "1" })
  const [first, ...rest] = filterOpts
  const narrowed = !!q || Object.values(filters).some(Boolean)

  if (catDef?.remote && abilitiesLoading && !filtered.length) return <MewLoading label={t("roster.loadingAbilities")} />
  if (catDef?.remote && MewData.remoteState.abilities === "error") {
    return <MewState icon="alert" alert title={t("roster.abilitiesErrorTitle")} lead={t("roster.abilitiesErrorLead")} />
  }

  const isOpen = (r: MewRec) => sel?.cat === cat && sel.id === r.id

  return (
    <>
      {first && <FilterChips group={first} value={filters[first.key] || ""} onPick={pick(first.key)} />}
      <div className="mp-spread">
        <div className="mp-row">
          {rest.map((g) => <FilterChips key={g.key} group={g} value={filters[g.key] || ""} onPick={pick(g.key)} />)}
          {(favCount > 0 || numberedHidden > 0 || filters.__numbered === "1" || filters.__fav === "1") && (
            <div className="mp-chips">
              {(favCount > 0 || filters.__fav === "1") && <MewChip on={filters.__fav === "1"} onClick={toggle("__fav")}>{t("roster.favoritesLabel", { count: favCount })}</MewChip>}
              {(numberedHidden > 0 || filters.__numbered === "1") && <MewChip on={filters.__numbered === "1"} onClick={toggle("__numbered")}>{t("roster.mutationShowAll")}</MewChip>}
            </div>
          )}
        </div>
        <div className="mp-row">
          {cat === "abilities" && (
            <div className="mp-segs" role="group" aria-label={t("roster.versionLabel")}>
              <MewSeg small on={filters.__up !== "1"} onClick={() => setFilters({ ...filters, __up: "" })}>{t("roster.base")}</MewSeg>
              <MewSeg small on={filters.__up === "1"} onClick={() => setFilters({ ...filters, __up: "1" })}>{t("roster.upgraded")}</MewSeg>
            </div>
          )}
          <label className="mp-row">
            <span className="mp-cap">{t("roster.sortLabel")}</span>
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              {(CX_SORT[cat] || []).map((s) => <option key={s.v} value={s.v}>{t(s.label)}</option>)}
            </select>
          </label>
          <div className="mp-segs" role="group" aria-label={t("roster.viewLabel")}>
            {VIEWS.map((v) => <MewSeg key={v} small on={view === v} onClick={() => setView(v)}>{t(`roster.view.${v}`)}</MewSeg>)}
          </div>
        </div>
      </div>

      <div className="mp-row" aria-live="polite">
        <span className="mp-cap"><span className="mp-num">{filtered.length.toLocaleString(locale)}</span> {t("roster.results", { n: filtered.length })}</span>
        {narrowed && <button type="button" className="mp-lnk mp-flush" onClick={clearAll}>{t("roster.clearFilters")}</button>}
      </div>

      {!filtered.length ? (
        <NoResults codex={codex} />
      ) : view === "rows" ? (
        <MewTable cat={cat} list={shown} isOpen={isOpen} onOpen={(id) => open(cat, id)} />
      ) : (
        <div className={view === "icons" ? "mp-grid" : "mp-pgrid"}>
          {shown.map((r) => {
            const Face = view === "icons" ? MewIconTile : MewPaperCard
            return <Face key={r.id} cat={cat} rec={r} active={isOpen(r)} favorite={isFav(cat, r)} onOpen={() => open(cat, r.id)} />
          })}
        </div>
      )}

      {canLoadMore && (
        <div className="mp-row mp-center">
          <MewButton onClick={loadMore}>{t("roster.loadMoreOf", { shown: shown.length, total: filtered.length })}</MewButton>
        </div>
      )}
    </>
  )
}

/** What each category lines up in columns; the rest show their badges. */
const COLUMNS: Record<string, { label: string; get: (r: MewRec) => React.ReactNode }[]> = {
  abilities: [
    { label: "label.mana", get: (r) => mewMana("abilities", r) },
    { label: "label.range", get: (r) => (r.target?.max_range ? `${r.target.min_range ?? 0}–${r.target.max_range}` : null) },
    { label: "label.damage", get: (r) => r.dmg?.damage && r.dmg.damage !== "0" ? mewAmount(r.dmg.damage) : null },
  ],
  items: [{ label: "label.shield", get: (r) => r.shield }, { label: "label.durability", get: (r) => r.durability }],
  characters: [{ label: "label.hp", get: (r) => r.hp }, { label: "label.move", get: (r) => r.move }],
}

function MewTable({ cat, list, isOpen, onOpen }: { cat: string; list: MewRec[]; isOpen: (r: MewRec) => boolean; onOpen: (id: string) => void }) {
  const t = useToolT(MEWGENICS_NS)
  const cols = COLUMNS[cat] || []
  return (
    <div className="mp-tblbox">
      <table className="mp-tbl">
        <thead>
          <tr>
            <th scope="col">{t("label.name")}</th>
            <th scope="col">{t("label.type")}</th>
            {cols.map((c) => <th key={c.label} scope="col">{t(c.label)}</th>)}
          </tr>
        </thead>
        <tbody>
          {list.map((r) => {
            const text = mewPlain(t, r)
            return (
              <tr key={r.id} className={cn(isOpen(r) && "mp-on")}>
                <td>
                  <button type="button" className="mp-rowbtn" data-cxid={r.id} aria-current={isOpen(r) || undefined} onClick={() => onOpen(r.id)}>
                    <MewMini cat={cat} rec={r} />
                    <span>
                      <span>{mewName(t, cat, r)}</span>
                      {text && <span className="mp-txt">{text}</span>}
                    </span>
                  </button>
                </td>
                <td>{mewBadges(t, cat, r).filter((b) => b.kind !== "hp").map((b) => b.label).join(" · ") || "—"}</td>
                {cols.map((c) => <td key={c.label} className="mp-num">{c.get(r) ?? "—"}</td>)}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
