"use client"

import * as React from "react"
import { useShowMore } from "@boffmedia/ui"
import { useToolT, useLocale, asMewLang, MEWGENICS_NS } from "../i18n"
import { MewData, select, useMewData } from "../mew-store"
import { MEW, type MewRec } from "../mew-util"
import { mewMana } from "../record-face"
import { CX_CAP, CX_FILTERS, MEW_CODEX_CATS, MEW_HOME, cxBuildHash, cxParseHash, cxSearchText, cxTitle, mewAreaOf, mewFolded, mewIsPage, type FilterDef, type MewAddress, type MewArea, type MewSel, type MewView, type TrailItem } from "./codex-config"
import { useMewNav } from "../nav"
import { mewRead, mewWrite } from "../storage"
import { scrollPortTo, scrollPortToSettled, scrollTopOf } from "../scrollport"

export interface FilterOption { value: string; label: string; count: number; color?: string; glyph?: string }
export interface FilterGroup extends FilterDef { options: FilterOption[] }
export interface MewHit { cat: string; rec: MewRec }

/** Below this width of the tool (not the window) the sheet replaces the list
 *  instead of sitting beside it. Same number as the skin's container query. */
const NARROW = 1020

const MEW_DAMAGE = (r: MewRec) => {
  const n = parseFloat(String(r.dmg?.damage ?? ""))
  return Number.isFinite(n) ? n : 0
}

/** Name hits first, then word starts, then anywhere in the text. */
function rankHits(cat: string, list: MewRec[], term: string): MewRec[] {
  const rank = (r: MewRec) => {
    const n = cxTitle(r).toLowerCase()
    return n.startsWith(term) ? 0 : n.includes(term) ? 1 : 2
  }
  return list
    .filter((r) => cxSearchText(cat, r).includes(term))
    .map((r) => ({ r, k: rank(r) }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.r)
}

/**
 * All codex state, derivations and navigation handlers. The shell, the bar, the
 * lists and the sheet are pure presenters of this model.
 *
 * The address is the state: what is browsed, the page's record, the open sheet,
 * filters and sort are all read back out of `nav.hash`, so the back button, a
 * pasted link and a click are one path. Only the search text is held locally,
 * because it changes on every keystroke.
 */
export function useMewCodex() {
  const t = useToolT(MEWGENICS_NS)
  const locale = asMewLang(useLocale())
  const { ready, error, rev } = useMewData(locale)
  const nav = useMewNav()
  const searchRef = React.useRef<HTMLInputElement>(null)
  // Ref to the codex container for scoped keyboard handling
  const codexRef = React.useRef<HTMLDivElement>(null)
  /** Where the list was before the sheet replaced it (narrow only). */
  const listScroll = React.useRef<number | null>(null)
  // Per-category state: preserve search/filters/sort when switching categories
  const catState = React.useRef<Record<string, { q: string; filters: Record<string, string>; sort: string }>>({})

  const addr = React.useMemo(() => cxParseHash(nav.hash), [nav.hash])
  const { cat, page, filters, sort } = addr
  const area = mewAreaOf(cat)

  const [q, setQ] = React.useState("")
  React.useEffect(() => setQ(addr.q), [addr.q, cat])

  const [view, setViewState] = React.useState<MewView>("cards")
  const [trail, setTrail] = React.useState<TrailItem[]>([])
  const [favIds, setFavIds] = React.useState<Set<string>>(new Set())

  const isNarrow = React.useCallback(() => (codexRef.current?.clientWidth ?? NARROW) < NARROW, [])

  const go = React.useCallback((patch: Partial<MewAddress>, mode: "push" | "replace" = "replace") => {
    const next = cxBuildHash({ ...addr, q, ...patch })
    if (mode === "push") nav.push(next)
    else nav.replace(next)
  }, [addr, q, nav])

  // A link to an entry that no longer resolves opens the list, not a blank sheet.
  const sel: (MewSel & { rec: MewRec }) | null = React.useMemo(() => {
    if (!ready || !addr.sel) return null
    const rec = select.get(addr.sel.cat, addr.sel.id) ?? (addr.sel.cat === "characters" ? select.char(addr.sel.id) : null)
    return rec ? { ...addr.sel, rec } : null
    // rev: abilities arrive after the structural categories
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, rev, addr.sel?.cat, addr.sel?.id])

  // ---------- list ----------
  const catDef = MEW.catBy[cat] ?? null
  const list: MewRec[] = React.useMemo(
    () => (ready && catDef && MewData.data[cat]) || [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, cat, rev],
  )
  const filterDefs = CX_FILTERS[cat] || []

  const filterOpts = React.useMemo<FilterGroup[]>(() => {
    // Catalogue keys ("data.rarity.rare") translate; anything else is already text.
    const tk = (s: string, v: string) => {
      if (!/^[a-z][\w]*(\.[\w]+)+$/.test(s)) return s
      return s === "browse.act" ? `${t(s)} ${v}` : t(s)
    }
    return filterDefs.map((fd) => {
      const counts: Record<string, number> = {}
      list.forEach((r) => {
        const v = fd.from(r)
        if (v != null && v !== "") counts[v] = (counts[v] || 0) + 1
      })
      const keys = Object.keys(counts)
      if (fd.order) keys.sort((a, b) => { const ia = fd.order!.indexOf(a), ib = fd.order!.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b) })
      else keys.sort((a, b) => counts[b] - counts[a] || a.localeCompare(b))
      return { ...fd, label: t(fd.label), options: keys.map((k) => ({ value: k, label: fd.labelFn ? tk(fd.labelFn(k), k) : k, count: counts[k], color: fd.colorFn?.(k), glyph: fd.glyphFn?.(k) })) }
    }).filter((g) => g.options.length > 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat, list, t])

  // Debounce search input (150ms) so filtering only runs on pause, not every keystroke
  const [debouncedQ, setDebouncedQ] = React.useState("")
  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQ(q), 150)
    return () => clearTimeout(timer)
  }, [q])
  const term = debouncedQ.trim().toLowerCase()
  // The settled search belongs to the address too, or walking back from a sheet
  // would land on the list without it.
  React.useEffect(() => {
    if (debouncedQ !== addr.q) go({ q: debouncedQ })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQ])

  const isFav = React.useCallback((c: string, rec: MewRec) => favIds.has(`${c}:${rec.id}`), [favIds])

  const filtered = React.useMemo(() => {
    const favOnly = filters.__fav === "1"
    // 488 of 760 mutations are bare numbered stat rolls (`numbered`, set by the
    // normalizer from the absence of a description AND a passive). They bury
    // the 272 real ones, so they are folded away until asked for.
    const showNumbered = filters.__numbered === "1"
    const upgraded = filters.__up === "1"
    const kept = list.filter((r) => {
      if (r.numbered && !showNumbered) return false
      if (cat === "abilities" && !!r.upgraded !== upgraded) return false
      for (const fd of filterDefs) {
        const fv = filters[fd.key]
        if (fv && fd.from(r) !== fv) return false
      }
      return !favOnly || isFav(cat, r)
    })
    const out = term ? rankHits(cat, kept, term) : kept
    const byName = (a: MewRec, b: MewRec) => cxTitle(a).localeCompare(cxTitle(b), locale)
    const stat = (k: string) => (a: MewRec, b: MewRec) => (b.stats?.[k] || 0) - (a.stats?.[k] || 0) || byName(a, b)
    const mana = (r: MewRec) => { const m = mewMana("abilities", r); return m == null ? 999 : m === "X" ? 99 : Number(m) }
    const cmp: Record<string, (a: MewRec, b: MewRec) => number> = {
      name: byName,
      rarity: (a, b) => (MEW.rarity(b.rarity).rank ?? 999) - (MEW.rarity(a.rarity).rank ?? 999) || byName(a, b),
      kind: (a, b) => String(a.kind).localeCompare(String(b.kind)) || byName(a, b),
      hp: (a, b) => (b.hp || 0) - (a.hp || 0) || byName(a, b),
      faction: (a, b) => String(a.faction).localeCompare(String(b.faction)) || byName(a, b),
      mana: (a, b) => mana(a) - mana(b) || byName(a, b),
      damage: (a, b) => MEW_DAMAGE(b) - MEW_DAMAGE(a) || byName(a, b),
      comfort: stat("comfort"), appeal: stat("appeal"), stimulation: stat("stimulation"),
    }
    if (sort !== "default") return out.slice().sort(cmp[sort] || byName)
    // What a cat can learn, then the rest of its collar, then what only enemies cast.
    const depth = (r: MewRec) => (r.group ? 0 : r.collar ? 1 : 2)
    if (cat === "abilities" && !term) return out.slice().sort((a, b) => depth(a) - depth(b) || byName(a, b))
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, term, filters, sort, cat, isFav, locale])

  const more = useShowMore(filtered, CX_CAP[view])
  React.useEffect(() => {
    more.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat, term, filters, sort, view])

  /** How many records the numbered-mutation fold is currently hiding. */
  const numberedHidden = React.useMemo(
    () => (filters.__numbered === "1" ? 0 : list.reduce((n, r) => n + (r.numbered ? 1 : 0), 0)),
    [list, filters.__numbered],
  )
  const favCount = React.useMemo(() => list.reduce((n, r) => n + (isFav(cat, r) ? 1 : 0), 0), [list, cat, isFav])

  /** Entries per codex category, narrowed by the search while on the home. */
  const counts = React.useMemo(() => {
    const out: Record<string, number> = {}
    if (!ready) return out
    MEW_CODEX_CATS.forEach((c) => {
      const all = (MewData.data[c] || []).filter((r) => !mewFolded(r))
      out[c] = term ? all.reduce((n, r) => n + (cxSearchText(c, r).includes(term) ? 1 : 0), 0) : all.length
    })
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, rev, term])

  /** Search across the whole codex, for the home. */
  const groups = React.useMemo(() => {
    if (!ready || cat !== MEW_HOME || !term) return []
    return MEW_CODEX_CATS
      .map((c) => ({ cat: c, hits: rankHits(c, (MewData.data[c] || []).filter((r) => !mewFolded(r)), term) }))
      .filter((g) => g.hits.length)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, rev, cat, term])

  const resolve = (list: { cat: string; id: string }[]): MewHit[] =>
    list.map((x) => ({ cat: x.cat, rec: select.get(x.cat, x.id) })).filter((x): x is MewHit => !!x.rec && !mewIsPage(x.cat))
  const recents = React.useMemo(() => (ready ? resolve(trail) : []), [ready, rev, trail])
  const favourites = React.useMemo(
    () => (ready ? resolve([...favIds].map((k) => ({ cat: k.slice(0, k.indexOf(":")), id: k.slice(k.indexOf(":") + 1) }))) : []),
    [ready, rev, favIds],
  )

  // ---------- navigation ----------
  const focusTile = (id: string) => requestAnimationFrame(() => {
    codexRef.current?.querySelector<HTMLElement>(`[data-cxid="${CSS.escape(id)}"]`)?.focus({ preventScroll: true })
  })

  /** Open any record from anywhere: page categories turn the page, the rest
   *  open in the side sheet over whatever is being browsed. */
  const open = React.useCallback((c: string, id: string) => {
    if (!MEW.catBy[c]) return
    if (mewIsPage(c)) {
      go({ cat: c, page: id, sel: null, zone: c === "events" ? addr.zone : null, q: "", filters: {}, sort: "default" }, "push")
      requestAnimationFrame(() => scrollPortTo(codexRef.current, 0))
      return
    }
    const wasOpen = !!addr.sel
    if (!wasOpen && isNarrow()) listScroll.current = scrollTopOf(codexRef.current)
    // First record and every link inside a sheet leave a step to walk back to;
    // hopping along the list does not.
    const inSheet = !!document.activeElement?.closest(".mp-side")
    go({ sel: { cat: c, id } }, !wasOpen || inSheet ? "push" : "replace")
    if (isNarrow()) requestAnimationFrame(() => scrollPortTo(codexRef.current, 0))
  }, [go, addr.sel, addr.zone, isNarrow])

  const close = React.useCallback(() => {
    const last = addr.sel?.id
    go({ sel: null })
    if (isNarrow() && listScroll.current != null) scrollPortToSettled(codexRef.current, listScroll.current)
    listScroll.current = null
    if (last) focusTile(last)
  }, [go, addr.sel, isNarrow])

  /** Walk back one step this tool made; from a standing start, close the sheet. */
  const back = React.useCallback(() => {
    if (!nav.back()) close()
  }, [nav, close])

  const pickCat = React.useCallback((k: string) => {
    catState.current[cat] = { q, filters, sort }
    const kept = catState.current[k] || { q: "", filters: {}, sort: "default" }
    // Typing on the home and then choosing a kind narrows the same search.
    const carried = cat === MEW_HOME && q ? { ...kept, q } : kept
    go({ cat: k, page: null, zone: null, ...(isNarrow() ? { sel: null } : {}), ...carried })
  }, [cat, q, filters, sort, go, isNarrow])

  const pickArea = React.useCallback((a: MewArea) => {
    if (a === "cats") return nav.go("builder")
    pickCat(a === "classes" ? "classes" : a === "run" ? "events" : MEW_HOME)
    scrollPortTo(codexRef.current, 0)
  }, [pickCat, nav])

  const setFilters = React.useCallback((next: Record<string, string>) => go({ filters: next }), [go])
  const setSort = React.useCallback((next: string) => go({ sort: next }), [go])
  const clearAll = React.useCallback(() => { setQ(""); go({ q: "", filters: {} }) }, [go])

  // Prev/next within the full filtered set (not capped at what is drawn)
  const selIdx = sel && sel.cat === cat ? filtered.findIndex((r) => r.id === sel.id) : -1
  const step = React.useCallback((d: 1 | -1) => {
    const next = selIdx >= 0 ? filtered[selIdx + d] : undefined
    if (next) go({ sel: { cat, id: next.id } })
  }, [selIdx, filtered, go, cat])

  // ---------- remembered on this device ----------
  React.useEffect(() => {
    if (!sel) return
    const item: TrailItem = { key: `${sel.cat}:${sel.rec.id}`, cat: sel.cat, id: sel.rec.id, name: cxTitle(sel.rec) }
    setTrail((prev) => {
      if (prev[0]?.key === item.key) return prev
      const updated = [item, ...prev.filter((x) => x.key !== item.key)].slice(0, 8)
      mewWrite("trail", updated)
      return updated
    })
  }, [sel])

  // One effect, because the reads are asynchronous (`toolStorage` is a promise
  // in both hosts). `alive`: a read can resolve after the tool has been closed.
  React.useEffect(() => {
    let alive = true
    void (async () => {
      const [trail, favs, view] = await Promise.all([
        mewRead<TrailItem[]>("trail"),
        mewRead<string[]>("favs"),
        mewRead<string>("view"),
      ])
      if (!alive) return
      if (Array.isArray(trail)) setTrail(trail)
      if (Array.isArray(favs)) setFavIds(new Set(favs))
      // "grid"/"list" are the names the previous two views were stored under.
      if (view === "cards" || view === "icons" || view === "rows") setViewState(view)
    })()
    return () => {
      alive = false
    }
  }, [])

  const setView = React.useCallback((v: MewView) => { setViewState(v); mewWrite("view", v) }, [])

  const toggleFav = React.useCallback((c: string, rec: MewRec) => {
    setFavIds((f) => {
      const key = `${c}:${rec.id}`
      const updated = new Set(f)
      if (updated.has(key)) updated.delete(key)
      else updated.add(key)
      mewWrite("favs", Array.from(updated))
      return updated
    })
  }, [])

  // A sheet that changes under its own button (back, a link, close) drops focus
  // on <body>, outside the container the key bindings listen on.
  React.useEffect(() => {
    if (!ready) return
    const id = requestAnimationFrame(() => {
      if (!document.activeElement || document.activeElement === document.body) codexRef.current?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(id)
  }, [ready, addr.sel?.cat, addr.sel?.id])

  // Keyboard: "/" searches, ↑/↓ walk the list while a sheet is open, ←/→ change
  // category, Esc clears the search and then closes the sheet.
  React.useEffect(() => {
    if (!ready) return
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const el = e.target as HTMLElement
      const tag = (el?.tagName || "").toLowerCase()
      const typing = tag === "input" || tag === "textarea" || tag === "select" || el?.isContentEditable
      if (e.key === "Escape") {
        if (typing && q) { e.preventDefault(); setQ(""); return }
        if (addr.sel) { e.preventDefault(); close() }
        return
      }
      if (typing) return
      if (e.key === "/") {
        e.preventDefault()
        if (area !== "codex") pickCat(MEW_HOME)
        requestAnimationFrame(() => searchRef.current?.focus())
      } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && selIdx >= 0) {
        e.preventDefault()
        step(e.key === "ArrowDown" ? 1 : -1)
      } else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && area === "codex" && tag !== "button") {
        e.preventDefault()
        const all = [MEW_HOME, ...MEW_CODEX_CATS]
        const i = all.indexOf(cat)
        pickCat(all[(i + (e.key === "ArrowRight" ? 1 : all.length - 1)) % all.length])
      }
    }
    const container = codexRef.current
    if (!container) return
    container.addEventListener("keydown", onKey)
    return () => container.removeEventListener("keydown", onKey)
  }, [ready, q, addr.sel, area, cat, selIdx, step, close, pickCat])

  return {
    ready, error, area, cat, page, zone: addr.zone, sel, catDef,
    q, setQ, term, filters, setFilters, sort, setSort, clearAll,
    view, setView, searchRef, codexRef,
    filterOpts, filtered, shown: more.visible, canLoadMore: more.hasMore, loadMore: more.showMore,
    counts, groups, recents, favourites, favCount, numberedHidden,
    abilitiesLoading: MewData.remoteState.abilities === "loading",
    canStep: selIdx >= 0, step,
    open, close, back, pickCat, pickArea, go,
    isFav, toggleFav,
  }
}

export type MewCodexModel = ReturnType<typeof useMewCodex>
