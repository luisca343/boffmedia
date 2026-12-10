// Pure rules of the variant tray (Formas and Paleta share them) and of the Variantes dialog.
// No React in here: the tray measures its width and feeds it in.

export type TrayRows = 1 | 2
export type TrayCell = 44 | 36

/** Gap between thumbnails, in px. Kept in one place so the tray and its model agree. */
export const TRAY_GAP = 6
/** With six or fewer items every thumbnail carries its name under it. */
export const NAMED_MAX = 6
/** Extra height of a thumbnail that carries a name. */
export const NAME_H = 44

export type TrayModel = {
  cols: number
  capacity: number
  /** Indices into the items, in order, that are drawn as thumbnails. */
  visible: number[]
  /** True when the last cell is «Ver las N» (it opens the dialog). */
  overflow: boolean
  /** Rows actually used, so the slot can be reserved before the data changes. */
  rows: number
}

/** Cell width: a thumbnail, or a wider cell when its name sits under it. */
export function cellWidth(cell: TrayCell, named: boolean): number {
  return named ? cell + 26 : cell
}

/**
 * What fits in the tray. At most `rows` rows; when not all fit the last cell is «Ver las N» and
 * the selected one is always among the visible thumbnails.
 */
export function trayModel(count: number, selected: number, opts: { rows: TrayRows; cell: TrayCell; width: number; named?: boolean }): TrayModel {
  const named = opts.named ?? count <= NAMED_MAX
  const w = cellWidth(opts.cell, named)
  const cols = Math.max(1, Math.floor((opts.width + TRAY_GAP) / (w + TRAY_GAP)))
  const capacity = cols * opts.rows
  if (count <= capacity) {
    return { cols, capacity, visible: Array.from({ length: count }, (_, i) => i), overflow: false, rows: Math.max(1, Math.ceil(count / cols)) }
  }
  // «Ver las N» is a wide cell: it takes two columns.
  const shown = Math.max(0, capacity - 2)
  const visible = Array.from({ length: shown }, (_, i) => i)
  // The picked one is never hidden behind «Ver las N»: it takes the last visible slot.
  if (selected >= shown && shown > 0) visible[shown - 1] = selected
  return { cols, capacity, visible, overflow: true, rows: opts.rows }
}

// ---- Captions ----------------------------------------------------------------------------------

export type Caption =
  | { key: "tray.captionForm"; values: { name: string } }
  | { key: "tray.captionFormBattle"; values: { name: string } }
  | { key: "tray.captionPalette"; values: { name: string } }
  | { key: "tray.captionPaletteNoArt"; values: { name: string } }
  | { key: "tray.captionGender"; values: { name: string } }
  | { key: "tray.captionGenderSame"; values: { name: string } }

/** The one caption line of a tray row: what is selected, and what is odd about it. */
export function caption(kind: "form" | "palette" | "gender", name: string, state: { noArt?: boolean; sameAsMale?: boolean; battleOnly?: boolean } = {}): Caption {
  if (kind === "form") return state.battleOnly ? { key: "tray.captionFormBattle", values: { name } } : { key: "tray.captionForm", values: { name } }
  if (kind === "palette") return state.noArt ? { key: "tray.captionPaletteNoArt", values: { name } } : { key: "tray.captionPalette", values: { name } }
  return state.sameAsMale ? { key: "tray.captionGenderSame", values: { name } } : { key: "tray.captionGender", values: { name } }
}

// ---- Alcremie and friends: groups by the sweet in the palette key -----------------------------------

export const SWEETS = ["strawberry", "star", "ribbon", "love", "flower", "clover", "berry", "pumpkin"] as const
export type Sweet = (typeof SWEETS)[number]

/** The sweet a palette key starts with (`strawberry_vanilla_cream`), or null when it has none. */
export function paletteGroup(key: string): Sweet | null {
  const head = key.toLowerCase().split(/[_\s-]/)[0]
  return (SWEETS as readonly string[]).includes(head) ? (head as Sweet) : null
}

/** The rest of the key after the sweet, as words: `strawberry_vanilla_cream` -> `Vanilla Cream`. */
export function palShort(key: string): string {
  const parts = key.split(/[_\s-]+/).filter(Boolean)
  const rest = paletteGroup(key) ? parts.slice(1) : parts
  return (rest.length ? rest : parts).map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(" ")
}

/** A form that only exists in battle (Mega, Gigamax…): the catalogue tags it `temp`. */
export function isBattleOnly(tags: readonly string[] | undefined | null): boolean {
  return (tags ?? []).includes("temp")
}

/** Groups of indices by sweet, in first-seen order; items with no sweet share one nameless group. */
export function groupBySweet<T>(items: readonly T[], keyOf: (item: T) => string): { sweet: Sweet | null; items: { item: T; index: number }[] }[] {
  const groups = new Map<Sweet | null, { item: T; index: number }[]>()
  items.forEach((item, index) => {
    const sweet = paletteGroup(keyOf(item))
    const list = groups.get(sweet)
    if (list) list.push({ item, index })
    else groups.set(sweet, [{ item, index }])
  })
  return [...groups].map(([sweet, list]) => ({ sweet, items: list }))
}

// ---- Two-dimensional arrows over thumbnails as drawn -----------------------------------------------

/** Left and Right follow the order; Up and Down pick the nearest thumbnail in the next row. */
export function moveGrid<T extends HTMLElement>(options: T[], current: T, key: string): T {
  const i = options.indexOf(current)
  if (i < 0) return options[0] ?? current
  if (key === "Home") return options[0]
  if (key === "End") return options[options.length - 1]
  if (key === "ArrowRight") return options[Math.min(options.length - 1, i + 1)]
  if (key === "ArrowLeft") return options[Math.max(0, i - 1)]
  const c = current.getBoundingClientRect()
  const cx = c.left + c.width / 2
  const cy = c.top + c.height / 2
  const dir = key === "ArrowDown" ? 1 : -1
  let best: { el: T; score: number } | null = null
  for (const el of options) {
    const r = el.getBoundingClientRect()
    const dy = (r.top + r.height / 2 - cy) * dir
    if (dy < 6) continue
    const score = Math.round(dy / 6) * 10000 + Math.abs(r.left + r.width / 2 - cx)
    if (!best || score < best.score) best = { el, score }
  }
  return best ? best.el : current
}

export const GRID_KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"]
