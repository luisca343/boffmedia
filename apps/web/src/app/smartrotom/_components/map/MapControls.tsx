import { Crosshair, Minus, Navigation, Plus } from "@boffmedia/ui"
import { GRID_CELL_BLOCKS } from "./constants"

/** The words the controls speak, supplied by the host so this file owns no i18n namespace. */
export interface MapLabels {
  north: string
  zoomIn: string
  zoomOut: string
  recenter: string
  /** «500 bloques» — the scale chip's caption. */
  scale: (blocks: number) => string
}

// Colours, radii and the two small sizes come from the host's `--map-*` theme.
const CHIP =
  "absolute z-[22] border border-solid backdrop-blur-[8px] bg-[color:var(--map-chip-bg)] border-[color:var(--map-chip-line)]"

/** Fixed north — the world doesn't rotate, so this orients rather than steers. */
export function Compass({ label }: { label: string }) {
  return (
    <div
      className={`${CHIP} left-4 top-4 grid h-11 w-11 place-items-center rounded-full text-[color:var(--map-chip-ink)]`}
      aria-hidden="true"
    >
      <span className="absolute top-[3px] text-[length:var(--map-fs-north)] font-extrabold text-[color:var(--map-accent)]">
        {label}
      </span>
      <Navigation size={18} strokeWidth={2} aria-hidden="true" focusable="false" />
    </div>
  )
}

const ZOOM_BUTTON =
  "inline-flex h-10 w-[2.625rem] items-center justify-center bg-transparent font-bold text-[color:var(--map-chip-ink)] transition-[background-color,color] duration-150 ease-tx hover:bg-[color:var(--map-chip-hover-bg)] hover:text-[color:var(--map-chip-hover-ink)]"

export function ZoomControls({
  onZoom,
  zoomIn,
  zoomOut,
}: {
  onZoom: (factor: number) => void
  zoomIn: string
  zoomOut: string
}) {
  return (
    <div className={`${CHIP} right-4 top-4 flex flex-col overflow-hidden rounded-[var(--map-r-md)]`}>
      <button type="button" onClick={() => onZoom(1.25)} aria-label={zoomIn} className={ZOOM_BUTTON}>
        <Plus size={18} strokeWidth={2} aria-hidden="true" focusable="false" />
      </button>
      <div className="h-px bg-[color:var(--map-chip-line)]" />
      <button type="button" onClick={() => onZoom(1 / 1.25)} aria-label={zoomOut} className={ZOOM_BUTTON}>
        <Minus size={18} strokeWidth={2} aria-hidden="true" focusable="false" />
      </button>
    </div>
  )
}

/** Turns the abstract zoom into a real distance — the bar IS 500 blocks at this scale. */
export function ScaleChip({ scale, bottom, label }: { scale: number; bottom: number; label: string }) {
  return (
    <div
      className={`${CHIP} left-4 flex flex-col gap-1 rounded-[var(--map-r-sm)] px-2.5 py-1.5 text-[length:var(--map-fs-chip)] font-bold text-[color:var(--map-chip-ink)]`}
      style={{ bottom }}
    >
      <span
        className="h-1 min-w-[1.5rem] rounded-sm bg-[color:var(--map-chip-ink)]"
        style={{ width: GRID_CELL_BLOCKS * scale }}
      />
      <span>{label}</span>
    </div>
  )
}

export function RecenterButton({ onClick, bottom, label }: { onClick: () => void; bottom: number; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      style={{ bottom, backgroundImage: "var(--map-fab-bg)", boxShadow: "var(--map-fab-shadow)" }}
      className="absolute right-[1.125rem] z-[24] grid h-[3.125rem] w-[3.125rem] place-items-center rounded-[var(--map-r-fab)] border border-solid border-[color:var(--map-fab-line)] text-[color:var(--map-fab-ink)] transition-transform duration-200 ease-tx hover:scale-105 active:scale-95"
    >
      <Crosshair size={20} strokeWidth={2} aria-hidden="true" focusable="false" />
    </button>
  )
}
