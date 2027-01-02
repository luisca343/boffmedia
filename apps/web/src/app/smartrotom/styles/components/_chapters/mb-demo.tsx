import type { Frame } from "@/app/smartrotom/trabajos/_components/model"
import type { Dealer, DealerModel } from "@/app/smartrotom/garaje/_hooks/useDealer"
import type { Board, Market } from "@/app/smartrotom/movilidad/_hooks/useMarket"
import type { Rental } from "@/app/smartrotom/movilidad/_hooks/useRental"
import "@/components/smartrotom/vial/vial.css"
import "../../../gps/gps.css"
import "../../../garaje/garaje.css"
import "../../../movilidad/movilidad.css"

// Catalogue data for Movilidad. Plain values only: nothing here reads MCEF, buys or signs.
const sold = (model: string, name: string, type: string, seats: number, price: number, trial = false): DealerModel => ({
  model, name, type, seats, price, trial, reason: price > 0 ? "" : "Sin precio", cargo: "27 huecos", speed: "120 km/h",
  paint: { stock: ["De serie", ""], _carmine: ["Carmín", ""], _ocean: ["Océano", ""], _forest: ["Bosque", ""], _obsidian: ["Obsidiana", ""] },
})

export const MB_DEALER: Dealer = {
  frame: {
    enabled: true, balance: 1240, x: 20, z: 30, more: false, result: "read", drive: { open: true, wait: "" },
    models: [sold("luxon", "Kyundai Luxon", "Todocamino", 5, 1800, true), sold("celereon", "Kyundai Celereon", "Turismo", 2, 3100), sold("tauran", "Vulpswagen Tauran", "Monovolumen", 5, 2200), sold("transporygon", "Vulpswagen Transporygon", "Furgoneta", 3, 2900), sold("elgyem", "Isuzubat Elgyem", "Camión", 3, 5200), sold("ponchu", "Hinorashi Ponchu", "Autobús", 29, 0)],
    orders: [
      { kind: "PURCHASE", ref: "o1", ticket: "t1", name: "Vulpswagen Tauran", model: "tauran", label: "De serie", finish: "stock", amount: 2200, plate: "1234 BCD", created: Date.UTC(2027, 0, 1, 18, 20), state: "PAID", status: "Por recoger", transaction: "1042", reversal: "0", sites: [{ site: "Puerto", blocks: 24, x: 34, z: 8 }] },
      { kind: "PAINT", ref: "o2", ticket: "t2", name: "Kyundai Luxon", model: "luxon", label: "Océano", previous: "De serie", finish: "_ocean", amount: 150, created: Date.UTC(2026, 11, 29, 11, 5), state: "DONE", status: "Hecho", transaction: "1017", reversal: "0", sites: [] },
    ],
  },
  offset: 0, busy: false, notice: "", request: async () => {}, hidePending: false,
}

const LISTING = { state: "LISTED", seller: false, buyer: false, finish: "", bay: "", remaining: 0 } as const
export const MB_BOARD: Board = {
  enabled: true, ok: true, sales: true, buyback: true, fleet: false, loans: [{ ticket: "l1", label: "Hinorashi Ponchu · 5501 BUS", state: "ACCEPTED", manager: false, service: "BUS" }], bays: ["puerto/b", "puerto/c"],
  cards: [
    { ...LISTING, ticket: "c1", model: "Kyundai Celereon", price: 2600, fee: 130, net: 2470, distance: 84.2, damage: 2 },
    { ...LISTING, ticket: "c2", model: "Orbeetle", price: 1400, fee: 70, net: 1330, distance: 212.4, damage: 0 },
    { ...LISTING, ticket: "c3", model: "Shelbok Mudstang T.G. 500", price: 3900, fee: 195, net: 3705, seller: true, distance: 31, damage: 0 },
  ],
}
export const mbMarket = (board: Board | null = MB_BOARD): Market => ({ board, busy: false, notice: null, offer: null, dropOffer: () => {}, send: () => {}, refresh: () => {} })

const PRICE = { model: "vespiquen", version: 1, fee: 80, deposit: 100, extension: 20, maximum: 100, fuel: 3000 }
const STATIONS = [
  { id: "hanakko", model: "vespiquen", coords: [30, 64, -20] },
  { id: "villa_hop", model: "vespiquen", coords: [4, 64, -56] },
  { id: "puertoa", model: "wailord", coords: [44, 64, 30] },
]
export const MB_RENT_IDLE: Frame = { stations: STATIONS, balance: 1240, now: 1000 }
export const MB_RENT_OFFER: Frame = { ...MB_RENT_IDLE, offer: { id: "o", price: PRICE, bay: "hanakko", capacity: { hanakko: "disponible", villa_hop: "reservada" }, expires: 1090 } }
export const MB_RENT_ACTIVE: Frame = { ...MB_RENT_IDLE, contract: { id: "c", price: PRICE, location: "hanakko", state: "ACTIVE", until: 2080, arrival: 0, extending: false, claimUntil: 0 } }
export const mbRental = (frame: Frame): Rental => ({ frame, status: "ready", busy: false, message: "", send: () => Promise.resolve(null), refresh: () => {} })
