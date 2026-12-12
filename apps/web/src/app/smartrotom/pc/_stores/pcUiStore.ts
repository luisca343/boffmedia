"use client"

import { create } from "zustand"
import type { PokemonFilter, SlotLoc, SmartView, Sort, UndoEntry } from "../_types/pc.types"
import type { PcPrefs } from "@boffmedia/shared"
import type { BoxTheme } from "../_utils/boxThemes"
import { loadBoxMeta, saveBoxMeta, type BoxMetaMap } from "../_utils/boxMeta"
import { loadSavedViews, saveSavedViews } from "../_utils/smartViews"
import { FLASH_MS, TOTAL_BOXES, UNDO_LIMIT } from "../_utils/constants"
import { loadSettings, saveSettings } from "../_utils/settings"
import { fromWire } from "../_utils/prefsSync"

/**
 * A slot's address as a string, so it can live in a Set. Selection, comparison and
 * the open detail drawer are all keyed by *position*, not by the content hash —
 * two identical clones share a hash, and "favourite this one" has to mean the one
 * the user clicked. (Marks are looked up by hash at the point of writing.)
 */
export const locId = (loc: SlotLoc): string =>
  loc.kind === "party" ? `party:${loc.index}` : `box:${loc.box}:${loc.index}`

export function parseLocId(id: string): SlotLoc | null {
  const parts = id.split(":")
  if (parts[0] === "party" && parts.length === 2) {
    return { kind: "party", index: Number(parts[1]) }
  }
  if (parts[0] === "box" && parts.length === 3) {
    return { kind: "box", box: Number(parts[1]), index: Number(parts[2]) }
  }
  return null
}

/** Where the account copy of the prefs stands. `idle` until the first load starts. */
export type SyncState = "idle" | "saving" | "saved" | "error"

/** Progress of the one move queue that may run at a time. */
export interface QueueState {
  done: number
  total: number
  label: string
}

let flashToken = 0

interface PcUiState {
  activeBox: number
  secondaryBox: number | null
  dualMode: boolean

  detail: SlotLoc | null
  /** Ctrl/Mayus + click selection (locIds). A plain click only opens `detail`. */
  selected: Set<string>
  /** Where a Mayus-range starts: the last plainly selected or toggled slot. */
  anchor: string | null
  compare: string[]

  /** The Pokémon picked up and waiting to be placed (pick-place). */
  hand: SlotLoc | null
  undo: UndoEntry[]
  /** Slots that just received a Pokémon (locIds); cleared after `FLASH_MS`. */
  flash: string[]
  /** The game refused a party move: party drops are off until the player re-reads. */
  partyLock: boolean
  moveNotice: "slow" | null
  queue: QueueState | null
  queueCancel: boolean
  /** Gender and item marks on the tiles. Persisted per device. */
  tileMarks: boolean
  /** Epoch ms of the previous visit (the Nuevo baseline); null until known. */
  lastVisit: number | null
  setLastVisit: (t: number) => void
  /** Dim everything that is not Nuevo, in place. */
  nuevoHighlight: boolean
  toggleNuevoHighlight: () => void
  /** Keys of Nuevo Pokémon already looked at this session. */
  nuevoSeen: ReadonlySet<string>
  markNuevoSeen: (key: string) => void

  filters: PokemonFilter
  search: string
  sort: Sort
  activeView: SmartView | null
  savedViews: SmartView[]

  boxMeta: BoxMetaMap
  syncState: SyncState
  setSyncState: (s: SyncState) => void
  /** Adopt the server's prefs and refresh the local cache from them. */
  applyPrefs: (p: PcPrefs) => void

  /** The app's real audio (TURN_ON/TURN_OFF) plays only while this is on. */
  sound: boolean
  setSound: (on: boolean) => void

  setActiveBox: (i: number) => void
  setSecondaryBox: (i: number | null) => void
  toggleDual: () => void

  setDetail: (loc: SlotLoc | null) => void
  /** Plain click: select one slot, open it in the inspector, drop any multi-selection. */
  selectOnly: (loc: SlotLoc) => void
  /** Ctrl + click. */
  toggleSelected: (id: string) => void
  /** Mayus + click: everything between the anchor and `id`, in the order given. */
  selectRange: (id: string, orderedIds: string[]) => void
  setSelected: (ids: string[]) => void
  clearSelection: () => void

  setHand: (loc: SlotLoc | null) => void
  pushUndo: (entry: UndoEntry) => void
  popUndo: () => UndoEntry | undefined
  clearUndo: () => void
  setFlash: (ids: string[]) => void
  setPartyLock: (on: boolean) => void
  setMoveNotice: (n: "slow" | null) => void
  setQueue: (q: QueueState | null) => void
  requestQueueCancel: () => void
  clearQueueCancel: () => void
  setTileMarks: (on: boolean) => void
  /** `null` on success, or a `pc` message key (the caller translates it). */
  toggleCompare: (id: string) => string | null
  setCompare: (ids: string[]) => void

  setFilters: (f: PokemonFilter) => void
  setSearch: (s: string) => void
  setSort: (s: Sort) => void
  applyView: (v: SmartView) => void
  clearFilters: () => void
  saveView: (v: SmartView) => void
  deleteView: (id: string) => void

  renameBox: (box: number, name: string) => void
  setBoxTheme: (box: number, theme: BoxTheme) => void
}

export const MAX_COMPARE = 4

export const usePcUi = create<PcUiState>((set, get) => ({
  activeBox: 0,
  secondaryBox: null,
  dualMode: false,

  detail: null,
  selected: new Set<string>(),
  anchor: null,
  compare: [],

  hand: null,
  undo: [],
  flash: [],
  partyLock: false,
  moveNotice: null,
  queue: null,
  queueCancel: false,
  tileMarks: true,
  lastVisit: null,
  setLastVisit: (lastVisit) => set({ lastVisit }),
  nuevoHighlight: false,
  toggleNuevoHighlight: () => set((s) => ({ nuevoHighlight: !s.nuevoHighlight })),
  nuevoSeen: new Set<string>(),
  markNuevoSeen: (key) =>
    set((s) => (s.nuevoSeen.has(key) ? s : { nuevoSeen: new Set(s.nuevoSeen).add(key) })),

  filters: {},
  search: "",
  sort: { field: "box", dir: "asc" },
  activeView: null,
  savedViews: [],

  boxMeta: {},
  syncState: "idle",
  setSyncState: (syncState) => set({ syncState }),
  applyPrefs: (p) => {
    const { boxMeta, savedViews, tileMarks, lastVisit } = fromWire(p)
    saveBoxMeta(boxMeta)
    saveSavedViews(savedViews)
    saveSettings({ tileMarks })
    set({ boxMeta, savedViews, tileMarks, lastVisit: lastVisit ?? null })
  },

  sound: true,
  setSound: (on) => set({ sound: on }),

  // Filters dim slots in place, so changing box keeps them: the sidebar counts
  // matches per box and the player walks the boxes with the filter on.
  setActiveBox: (i) => set({ activeBox: Math.max(0, Math.min(TOTAL_BOXES - 1, i)) }),
  setSecondaryBox: (i) => set({ secondaryBox: i }),
  toggleDual: () => {
    const { dualMode, secondaryBox, activeBox } = get()
    const on = !dualMode
    set({
      dualMode: on,
      secondaryBox: on && secondaryBox == null ? (activeBox + 1) % TOTAL_BOXES : secondaryBox,
    })
  },

  setDetail: (loc) => set({ detail: loc }),
  selectOnly: (loc) => set({ detail: loc, selected: new Set(), anchor: locId(loc) }),
  toggleSelected: (id) =>
    set((s) => {
      const next = new Set(s.selected)
      // A first Ctrl+click folds the slot already open in the inspector into the group.
      if (next.size === 0 && s.detail && locId(s.detail) !== id) next.add(locId(s.detail))
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return { selected: next, anchor: id }
    }),
  selectRange: (id, orderedIds) =>
    set((s) => {
      const from = s.anchor ?? (s.detail ? locId(s.detail) : null)
      const a = from == null ? -1 : orderedIds.indexOf(from)
      const b = orderedIds.indexOf(id)
      if (a < 0 || b < 0) return { selected: new Set([...s.selected, id]), anchor: id }
      const [lo, hi] = a <= b ? [a, b] : [b, a]
      return { selected: new Set(orderedIds.slice(lo, hi + 1)) }
    }),
  setSelected: (ids) => set({ selected: new Set(ids) }),
  clearSelection: () => set({ selected: new Set(), anchor: null }),

  setHand: (loc) => set({ hand: loc }),
  pushUndo: (entry) => set((s) => ({ undo: [...s.undo, entry].slice(-UNDO_LIMIT) })),
  popUndo: () => {
    const { undo } = get()
    if (undo.length === 0) return undefined
    set({ undo: undo.slice(0, -1) })
    return undo[undo.length - 1]
  },
  clearUndo: () => set({ undo: [] }),
  setFlash: (ids) => {
    const token = ++flashToken
    set({ flash: ids })
    if (typeof window === "undefined") return
    window.setTimeout(() => {
      if (token === flashToken) set({ flash: [] })
    }, FLASH_MS)
  },
  setPartyLock: (on) => set({ partyLock: on }),
  setMoveNotice: (n) => set({ moveNotice: n }),
  setQueue: (q) => set(q ? { queue: q } : { queue: null, queueCancel: false }),
  requestQueueCancel: () => set({ queueCancel: true }),
  clearQueueCancel: () => set({ queueCancel: false }),
  setTileMarks: (on) => {
    saveSettings({ tileMarks: on })
    set({ tileMarks: on })
  },
  toggleCompare: (id) => {
    const { compare } = get()
    if (compare.includes(id)) {
      set({ compare: compare.filter((x) => x !== id) })
      return null
    }
    if (compare.length >= MAX_COMPARE) return "compare.max"
    set({ compare: [...compare, id] })
    return null
  },
  setCompare: (ids) => set({ compare: ids }),

  setFilters: (f) => set({ filters: f, activeView: null }),
  setSearch: (s) => set({ search: s, activeView: null }),
  setSort: (s) => set({ sort: s }),
  applyView: (v) => set({ filters: v.filters ?? {}, search: v.search ?? "", activeView: v }),
  clearFilters: () => set({ filters: {}, search: "", activeView: null }),
  saveView: (v) =>
    set((s) => {
      const next = [...s.savedViews, v]
      saveSavedViews(next)
      return { savedViews: next, activeView: v }
    }),
  deleteView: (id) =>
    set((s) => {
      const next = s.savedViews.filter((v) => v.id !== id)
      saveSavedViews(next)
      return {
        savedViews: next,
        activeView: s.activeView?.id === id ? null : s.activeView,
        filters: s.activeView?.id === id ? {} : s.filters,
        search: s.activeView?.id === id ? "" : s.search,
      }
    }),

  renameBox: (box, name) =>
    set((s) => {
      const next: BoxMetaMap = { ...s.boxMeta, [box]: { ...s.boxMeta[box], name: name.trim() || undefined } }
      saveBoxMeta(next)
      return { boxMeta: next }
    }),
  setBoxTheme: (box, theme) =>
    set((s) => {
      const next: BoxMetaMap = { ...s.boxMeta, [box]: { ...s.boxMeta[box], theme } }
      saveBoxMeta(next)
      return { boxMeta: next }
    }),
}))

/**
 * Box names, wallpapers and saved views live in localStorage, which does not exist
 * during SSR. Reading them in the store's initialiser would hydrate-mismatch, so
 * they are pulled in once on the client instead.
 */
export function hydratePcUi(): void {
  usePcUi.setState({ boxMeta: loadBoxMeta(), savedViews: loadSavedViews(), tileMarks: loadSettings().tileMarks })
}
