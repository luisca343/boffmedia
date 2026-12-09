"use client"

import { Fragment, useEffect, useMemo, useRef, type ReactNode } from "react"
import type { Region } from "@boffmedia/shared"
import { useMapView } from "../../_hooks/useMapView"
import { GRID_CELL_BLOCKS, type Position } from "./constants"
import { RegionLayer } from "./RegionLayer"
import { Compass, RecenterButton, ScaleChip, ZoomControls, type MapLabels } from "./MapControls"

/** How far inside the edge an off-screen indicator sits. */
const EDGE_MARGIN = 34

/** Anything the map can place: an id and a spot on the X/Z plane. */
export interface MapItem extends Position {
  id: string
}

/** What a host's pin renderer is told: where on screen, and whether it is the selection. */
export interface PinProps<T> {
  item: T
  x: number
  y: number
  selected: boolean
}

export interface OffscreenPinProps<T> extends PinProps<T> {
  /** Radians, screen-space, from the viewport centre toward the item. */
  angle: number
}

/** The camera's projection, handed to the host's under-pin layer. */
export interface MapContext<T = MapItem> {
  project: (x: number, z: number) => { x: number; y: number }
  width: number
  height: number
  /** The items on screen and where each landed, for a layer that must keep clear of them. */
  placed: { item: T; x: number; y: number }[]
}

/**
 * The pan/zoom field: ink-or-neon region polygons, a graticule, and the host's own pins.
 * Everything that knows what a pin IS (a taxi stop, a quest giver) stays with the host;
 * colours come from the host's `--map-*` custom properties.
 */
export function MapCanvas<T extends MapItem>({
  items,
  regions,
  home,
  selected,
  renderPin,
  renderOffscreen,
  renderLayer,
  framing = "journey",
  reduceMotion,
  bottomInset = 0,
  rightInset = 0,
  floatChips = true,
  recenterSignal,
  labels,
  fit,
  children,
}: {
  items: T[]
  regions: Region[]
  /** The camera's first position and where «recenter» flies back to — the player in Taxi. */
  home: Position
  selected: T | null
  renderPin: (pin: PinProps<T>) => ReactNode
  /** Drawn at the edge for an item that has panned off screen; omit for none. */
  renderOffscreen?: (pin: OffscreenPinProps<T>) => ReactNode
  /** Drawn under the pins and over the graticule: a route line, the player's marker. */
  renderLayer?: (ctx: MapContext<T>) => ReactNode
  /** On selecting: `journey` frames home and the item together; `centre` centres on the item. */
  framing?: "journey" | "centre"
  reduceMotion: boolean
  /** Pixels of map hidden behind a sheet or card: the camera centres above them. */
  bottomInset?: number
  /** Pixels of map hidden behind a docked card on the right: the camera centres in the map left of them. */
  rightInset?: number
  /** Whether the scale chip and the recenter button ride up with `bottomInset`; false keeps them in the corner. */
  floatChips?: boolean
  /** Increment to fly the camera back to `home`. */
  recenterSignal: number
  labels: MapLabels
  /**
   * Open framed on these points (with `pad` px round them, `top` px at the top edge) instead of at the default zoom on
   * `home`. Applied once, when the box is measured, and skipped if an item starts selected
   * (that item's own centring wins). Omit to keep the default framing (Taxi).
   */
  fit?: { points: Position[]; pad?: number; top?: number; clearScale?: number }
  /** The host's floating card or cartouche. */
  children?: ReactNode
}) {
  const { ref, vp, view, anchorX, anchorY, touched, project, zoomBy, recenter, frame, centerOn, fitTo, measured, handlers, dragging } =
    useMapView({
    home,
    bottomInset,
    rightInset,
    reduceMotion,
  })

  // Selecting an item frames it — in Taxi the whole journey, both ends visible at once,
  // which is the question the player is actually asking ("how far is that?").
  useEffect(() => {
    if (!selected) return
    if (framing === "centre") centerOn(selected)
    else frame(selected)
    // `frame` changes identity with home; re-framing on every step would fight the
    // player's own panning.
  }, [selected?.id])

  const fitted = useRef(false)
  const refitted = useRef(false)
  const startedSelected = useRef(selected !== null)
  useEffect(() => {
    if (!fit || !measured || fitted.current) return
    fitted.current = true
    // Regions already here when the box is measured are in this fit; otherwise they get one more below.
    refitted.current = regions.length > 0
    if (!startedSelected.current) fitTo(fit.points, fit.pad, fit.top, fit.clearScale)
  }, [measured])

  // On a cold cache the regions arrive after the first view was fitted: frame them once too, as
  // long as the player has not moved the map or picked an item since.
  useEffect(() => {
    if (!fit || !fitted.current || refitted.current || regions.length === 0) return
    refitted.current = true
    if (startedSelected.current || touched.current || selected) return
    fitTo(fit.points, fit.pad, fit.top, fit.clearScale)
  }, [regions.length])

  useEffect(() => {
    if (recenterSignal > 0) recenter()
  }, [recenterSignal])

  const projected = useMemo(
    () =>
      items.map((item) => {
        const pt = project(item.x, item.z)
        const onScreen = pt.x > -20 && pt.x < vp.w + 20 && pt.y > -20 && pt.y < vp.h + 20
        return { item, pt, onScreen }
      }),
    // The projection depends on the live view, which is a ref — these deps are what
    // actually change it.
    [items, vp, view.cx, view.cz, view.s, project],
  )

  // The graticule pans with the map: one major cell is GRID_CELL_BLOCKS blocks, so its
  // pixel size is the zoom, and its offset is the camera modulo one cell.
  const cell = GRID_CELL_BLOCKS * view.s
  const gridOffsetX = (anchorX - view.cx * view.s) % cell
  const gridOffsetY = (anchorY - view.cz * view.s) % cell
  const grid = {
    backgroundImage:
      "linear-gradient(var(--map-grid-major) 1px, transparent 1px)," +
      "linear-gradient(90deg, var(--map-grid-major) 1px, transparent 1px)," +
      "linear-gradient(var(--map-grid-minor) 1px, transparent 1px)," +
      "linear-gradient(90deg, var(--map-grid-minor) 1px, transparent 1px)",
    backgroundSize: `${cell}px ${cell}px, ${cell}px ${cell}px, ${cell / 5}px ${cell / 5}px, ${cell / 5}px ${cell / 5}px`,
    backgroundPosition: `${gridOffsetX}px ${gridOffsetY}px`,
  }

  const visibleBottom = vp.h - bottomInset
  const visibleRight = vp.w - rightInset

  return (
    <div
      ref={ref}
      className="absolute inset-0 select-none overflow-hidden touch-none"
      style={{ cursor: dragging ? "grabbing" : "grab" }}
      {...handlers}
    >
      <div
        className="absolute inset-0"
        style={{ backgroundColor: "var(--map-field)", backgroundImage: "var(--map-glow)" }}
      />

      <RegionLayer
        regions={regions}
        tx={anchorX - view.cx * view.s}
        ty={anchorY - view.cz * view.s}
        scale={view.s}
      />

      <div className="pointer-events-none absolute -inset-0.5" style={grid} />

      {renderLayer?.({
        project,
        width: vp.w,
        height: vp.h,
        placed: projected.filter((p) => p.onScreen).map(({ item, pt }) => ({ item, x: pt.x, y: pt.y })),
      })}

      {projected
        .filter((p) => p.onScreen)
        .map(({ item, pt }) => (
          <Fragment key={item.id}>
            {renderPin({ item, x: pt.x, y: pt.y, selected: selected?.id === item.id })}
          </Fragment>
        ))}

      {renderOffscreen &&
        projected
          .filter((p) => !p.onScreen)
          .map(({ item, pt }) => {
            const angle = Math.atan2(pt.y - anchorY, pt.x - anchorX)
            const radius = visibleRight / 2 - EDGE_MARGIN
            const x = Math.max(EDGE_MARGIN, Math.min(visibleRight - EDGE_MARGIN, anchorX + Math.cos(angle) * radius))
            const y = Math.max(EDGE_MARGIN, Math.min(visibleBottom - EDGE_MARGIN, anchorY + Math.sin(angle) * radius))
            return (
              <Fragment key={`off-${item.id}`}>
                {renderOffscreen({ item, x, y, angle, selected: selected?.id === item.id })}
              </Fragment>
            )
          })}

      <Compass label={labels.north} />
      <ZoomControls onZoom={zoomBy} zoomIn={labels.zoomIn} zoomOut={labels.zoomOut} />
      <ScaleChip scale={view.s} bottom={(floatChips ? bottomInset : 0) + 16} label={labels.scale(GRID_CELL_BLOCKS)} />
      <RecenterButton onClick={recenter} bottom={(floatChips ? bottomInset : 0) + 18} label={labels.recenter} />

      {children}
    </div>
  )
}
