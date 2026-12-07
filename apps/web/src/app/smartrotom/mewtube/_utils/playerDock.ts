/** What the dock needs to draw one video: the id plus a small snapshot (Tube-Library, Fase 4). */
export interface PlayerItem {
  id: string
  title: string
  channel: string
  thumb?: string
  /** The video as the device Historial draws it; visitors without a player get their visit recorded from it. */
  deviceSnapshot?: Record<string, unknown>
}

/**
 * Where the one player is: nowhere (`closed`), over the watch page's slot
 * (`slot`), or docked in the corner of the app (`docked`).
 */
export type DockMode = "closed" | "slot" | "docked"

export interface DockState {
  item: PlayerItem | null
  mode: DockMode
}

export type DockAction =
  | { type: "slot"; item: PlayerItem }
  | { type: "slotLost"; playing: boolean; id: string }
  | { type: "dock" }
  | { type: "expand" }
  | { type: "close" }

export const DOCK_INITIAL: DockState = { item: null, mode: "closed" }

/**
 * Plan D-54. A watch page registers its slot with its video: a different id
 * replaces the item (one audio source, B-48), the same id re-attaches without
 * touching the player. A slot that goes away docks the player while it plays
 * and closes it otherwise; Minirreproductor docks on demand; Cerrar removes it.
 * A `slotLost` from a video that is no longer the item (a stale cleanup) is ignored.
 */
export function dockReducer(state: DockState, action: DockAction): DockState {
  switch (action.type) {
    case "slot":
      if (state.item?.id === action.item.id) {
        const same = state.item
        const changed = same.title !== action.item.title || same.channel !== action.item.channel || same.thumb !== action.item.thumb
        return { item: changed ? action.item : same, mode: "slot" }
      }
      return { item: action.item, mode: "slot" }
    case "slotLost":
      if (state.mode !== "slot" || state.item?.id !== action.id) return state
      return action.playing ? { ...state, mode: "docked" } : DOCK_INITIAL
    case "dock":
      return state.mode === "slot" ? { ...state, mode: "docked" } : state
    case "expand":
      return state.mode === "docked" ? { ...state, mode: "slot" } : state
    case "close":
      return DOCK_INITIAL
  }
}

/** The rectangle of `slot` that is not clipped by `viewport`, as clip-path inset() distances (px). */
export function clipInsets(
  slot: { left: number; top: number; right: number; bottom: number },
  viewport: { left: number; top: number; right: number; bottom: number },
): { top: number; right: number; bottom: number; left: number } {
  return {
    top: Math.max(0, viewport.top - slot.top),
    right: Math.max(0, slot.right - viewport.right),
    bottom: Math.max(0, slot.bottom - viewport.bottom),
    left: Math.max(0, viewport.left - slot.left),
  }
}
