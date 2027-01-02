import * as React from "react"
import type { GarageModel, RoadGarage, RoadView, ServiceFrame } from "@/services/mcef/mcefApi"
import { toPlan } from "@/components/smartrotom/vial"
import type { GarageDesk, ServiceNotice } from "@/app/smartrotom/garaje/_hooks/useGarageService"
import { buildFleet } from "@/app/smartrotom/garaje/_utils/fleet"
import fixture from "@/app/smartrotom/gobierno/_utils/__fixtures__/red-ensayo.json"
import "@/components/smartrotom/vial/vial.css"
import "../../../garaje/garaje.css"

// Catalogue data for Garaje. Plain values only: nothing here reads MCEF or the session.
const model = (id: string, name: string, family: GarageModel["family"], seats: number): GarageModel => ({ id, name, family, seats, available: true })
export const GJ_CATALOG: GarageModel[] = [
  model("vespiquen", "Vespiquen 125", "scooter", 2),
  model("trueon", "Totoyota Spritzer Trueon", "car", 5),
  model("celereon", "Kyundai Celereon", "car", 2),
  model("tauran", "Vulpswagen Tauran", "mpv", 5),
  model("luxon", "Kyundai Luxon", "suv", 5),
  model("mudstang", "Shelbok Mudstang T.G. 500", "car", 4),
  model("meowta", "Mawzda Meowta XM-5", "car", 2),
  model("transporygon", "Vulpswagen Transporygon", "van", 3),
  model("elgyem", "Isuzubat Elgyem", "truck", 3),
  model("ponchu", "Hinorashi Ponchu", "bus", 29),
  model("dailix", "Ivecko Dailix 72", "recovery", 3),
  model("wailord", "Yamaskha Wailord", "boat", 8),
]

export const GJ_PLAN = toPlan(fixture.view as unknown as RoadView)
export const GJ_PLAYER = { x: 14, z: 22 }

const VEHICLES: ServiceFrame["vehicles"] = [
  { ref: "r1", code: "2F30DC11", model: "Kyundai Luxon", state: "WORLD", owner: true, active: false },
  { ref: "r7", code: "4E97B05C", model: "Vulpswagen Tauran", state: "WORLD", owner: false, active: false },
]

export const GJ_GARAGE: RoadGarage = {
  revision: "demo",
  synced: true,
  truncated: false,
  catalog: GJ_CATALOG,
  history: ["Totoyota Spritzer Trueon", "Hinorashi Ponchu", "Vespiquen 125"],
  vehicles: [
    { ref: "v1", code: "2F30DC11", model: "Kyundai Luxon", live: true, driving: false, marked: true, pinned: true, x: 34, z: 6, distance: 26, fuel: 8400, damage: 0 },
    { ref: "v2", code: "9C04E7A2", model: "Vespiquen 125", live: true, driving: false, marked: false, pinned: false, x: 2, z: -48, distance: 71, fuel: 3150, damage: 4 },
    { ref: "v3", code: "71B8F0C6", model: "Totoyota Spritzer Trueon", live: false, driving: false, marked: false, pinned: false, x: 38, z: -58, distance: 84 },
  ],
  files: [
    { code: "C5A2190E", model: "Shelbok Mudstang T.G. 500", state: "STORED" },
    { code: "D11F6A38", model: "Isuzubat Elgyem", state: "REVIEW", reason: "DUPLICATE" },
  ],
}
export const GJ_FLEET = buildFleet(GJ_GARAGE, VEHICLES)

export const GJ_FRAME: ServiceFrame = {
  enabled: true,
  ref: "r1",
  ticket: "demo",
  result: "read",
  towWait: 0,
  unstickWait: 38,
  canHelp: true,
  busy: false,
  close: true,
  kind: "TURISMO",
  vehicles: VEHICLES,
  bays: [
    { id: "puerto/a", x: 34, z: 8, blocks: 24, status: "occupied", nearby: true, parked: true },
    { id: "puerto/b", x: 34, z: 8, blocks: 24, status: "held", nearby: true, parked: false },
    { id: "puerto/c", x: 34, z: 8, blocks: 24, status: "free", nearby: true, parked: false },
    { id: "villa_alta/a", x: 4, z: -56, blocks: 80, status: "free", nearby: false, parked: false },
    { id: "villa_alta/b", x: 4, z: -56, blocks: 80, status: "unknown", nearby: false, parked: false },
  ],
  loans: [
    { name: "Ana", until: 0, cargo: false, help: true },
    { name: "Beto", until: Date.UTC(2026, 11, 27, 11, 15), cargo: true, help: false },
  ],
}

export const GJ_JOB: NonNullable<ServiceFrame["job"]> = { number: "7BF123DE", phase: "drive", tow: true, destination: "puerto/c", travel: true, physical: false, assisted: false, remaining: 370, eta: 74, x: 2, z: -20, blocks: 44 }

/** A desk that answers nothing: the catalogue shows states, it does not run the service. */
export function gjDesk(frame: ServiceFrame | null = GJ_FRAME, notice: ServiceNotice | null = null): GarageDesk {
  return { available: true, vehicles: frame?.vehicles ?? [], current: frame, job: frame?.job ?? null, notice, blocked: notice?.kind === "lost", send: () => {}, refresh: () => {} }
}

/** The app's root around loose pieces. The size container would collapse them, so it is switched off here. */
export function GjBench({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={`gj-root !h-auto !flex-none !overflow-visible !bg-transparent ![container-type:normal] ${className ?? ""}`}>{children}</div>
}
