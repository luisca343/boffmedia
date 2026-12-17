"use client"

import * as React from "react"
import { GarageBoard } from "@/app/smartrotom/garaje/_components/GarageBoard"
import { Workshop } from "@/app/smartrotom/garaje/_components/Workshop"
import { VehicleSheet } from "@/app/smartrotom/garaje/_components/VehicleSheet"
import { VehicleRail } from "@/app/smartrotom/garaje/_components/VehicleRail"
import { plotLabel } from "@/app/smartrotom/garaje/_utils/vehicle"
import { Sample, Section } from "../showcase-shared"
import { GJ_DEMO_ACTIVE, GJ_DEMO_LAST_SEEN, GJ_DEMO_VEHICLES } from "./gj-demo"

/**
 * The whole Garaje screen at 1440 x 762, the app's real height (810 minus the 48 px nav). Built
 * from the production frame and parts with demo data; the rail works, so the selection can be
 * tried here. The frame is fixed-width, so on a narrow catalogue it scrolls sideways.
 */
function GjComposition() {
  const [selected, setSelected] = React.useState<string | null>(GJ_DEMO_VEHICLES[0].ref)
  const [markedOnly, setMarkedOnly] = React.useState(false)
  const vehicle = GJ_DEMO_VEHICLES.find((v) => v.ref === selected) ?? null
  const index = vehicle ? GJ_DEMO_VEHICLES.indexOf(vehicle) : -1
  return (
    <div className="gj-app flex h-[762px] w-[1440px] max-w-none flex-col overflow-hidden bg-gj-paper font-gj text-gj-ink">
      <GarageBoard
        workshop={<Workshop vehicle={vehicle} />}
        sheet={
          <VehicleSheet vehicle={vehicle} plot={index >= 0 ? plotLabel(index) : ""} onRoute={() => {}} onToggleMark={() => {}} />
        }
        rail={
          <VehicleRail
            vehicles={GJ_DEMO_VEHICLES}
            selectedRef={selected}
            onSelect={setSelected}
            markedOnly={markedOnly}
            onMarkedOnlyChange={setMarkedOnly}
          />
        }
      />
    </div>
  )
}

/** The workshop composition: the active vehicle, the last-seen vehicle, and the empty bay. */
export function GjTallerChapter() {
  return (
    <>
      <Section id="gj-taller-completo" kicker="Taller" title="Pantalla completa" lead={<>Garaje a 1440 × 762, la altura real de la app. Escena, ficha y plazas con la misma composición que en el juego.</>}>
        <Sample title="Garaje · 1440 × 762" code="<GarageBoard /> + <Workshop /> + <VehicleSheet /> + <VehicleRail />" app="gj" canvas={false} padded={false} col>
          <div className="w-full overflow-x-auto">
            <GjComposition />
          </div>
        </Sample>
      </Section>

      <Section id="gj-taller-activo" kicker="Taller" title="Vehículo activo" lead={<>Escena y ficha. El coche que conduces ocupa la bahía.</>}>
        <Sample title="Conduciendo" code="<Workshop vehicle /> + <VehicleSheet />" app="gj" canvas={false} col>
          <div className="grid w-full gap-4 lg:grid-cols-[minmax(0,1fr)_480px]">
            <Workshop vehicle={GJ_DEMO_ACTIVE} />
            <VehicleSheet vehicle={GJ_DEMO_ACTIVE} plot={plotLabel(0)} onRoute={() => {}} onToggleMark={() => {}} />
          </div>
        </Sample>
      </Section>

      <Section id="gj-taller-ultimo" kicker="Taller" title="Última ubicación" lead={<>Un coche que no está cargado en el mundo se muestra con su última posición conocida, sin hora relativa.</>}>
        <Sample title="Último avistamiento" code="status: lastSeen" app="gj" canvas={false} col>
          <div className="grid w-full gap-4 lg:grid-cols-[minmax(0,1fr)_480px]">
            <Workshop vehicle={GJ_DEMO_LAST_SEEN} />
            <VehicleSheet vehicle={GJ_DEMO_LAST_SEEN} plot={plotLabel(2)} onRoute={() => {}} onToggleMark={() => {}} />
          </div>
        </Sample>
      </Section>

      <Section id="gj-taller-vacio" kicker="Taller" title="Taller vacío" lead={<>Sin vehículo seleccionado la bahía muestra su mensaje y la ficha pide elegir una plaza.</>}>
        <Sample title="Sin vehículos" code="<Workshop vehicle={null} />" app="gj" canvas={false} col>
          <div className="grid w-full gap-4 lg:grid-cols-[minmax(0,1fr)_480px]">
            <Workshop vehicle={null} />
            <VehicleSheet vehicle={null} plot="00" onRoute={() => {}} onToggleMark={() => {}} />
          </div>
        </Sample>
      </Section>
    </>
  )
}
