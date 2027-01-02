import type { Size } from "@/components/smartrotom/vial"

export type Layout = "wide" | "game" | "phone"
type Room = { left: number; right: number; top: number; bottom: number }

/** The same steps as movilidad.css: what the sheets cover decides where the map has room. */
export const layoutOf = ({ width, height }: Size): Layout => (width <= 720 ? "phone" : height <= 560 ? "game" : "wide")

/** The room of the map between the list and the card of «Mis vehículos». */
export const FLEET_ROOM = (s: Size): Room => ({ wide: { left: 440, right: 490, top: 70, bottom: 60 }, game: { left: 390, right: 70, top: 50, bottom: 40 }, phone: { left: 40, right: 60, top: 50, bottom: s.height * 0.62 + 24 } })[layoutOf(s)]

/** With the rental sheet alone over the map. */
export const RENT_ROOM = (s: Size): Room => ({ wide: { left: 450, right: 90, top: 60, bottom: 60 }, game: { left: 390, right: 70, top: 40, bottom: 40 }, phone: { left: 40, right: 60, top: 50, bottom: s.height * 0.66 + 24 } })[layoutOf(s)]
