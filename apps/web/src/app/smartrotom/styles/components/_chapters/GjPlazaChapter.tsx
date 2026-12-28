"use client"

import * as React from "react"
import type { ServiceFrame } from "@/services/mcef/mcefApi"
import { GarageView } from "@/app/smartrotom/garaje/_components/GarageView"
import type { GaragePanel, GarageTab } from "@/app/smartrotom/garaje/_types/fleet"
import { Sample, Section } from "../showcase-shared"
import { GJ_FLEET, GJ_FRAME, GJ_GARAGE, GJ_JOB, GJ_PLAN, GJ_PLAYER, gjDesk } from "./gj-demo"

/** The production view with demo data, at a fixed size. The list, the sections and the panels all work. */
function Plaza({ width, height, start = 0, panel, tab, frame = GJ_FRAME }: { width: number; height: number; start?: number; panel?: GaragePanel; tab?: GarageTab; frame?: ServiceFrame }) {
  const [key, setKey] = React.useState(GJ_FLEET[start].key)
  const selected = GJ_FLEET.find((e) => e.key === key) ?? null
  const spoken = selected?.code === "2F30DC11" || selected?.code === "C5A2190E" || selected?.state === "borrowed" ? frame : null
  return (
    <div className="w-full overflow-x-auto">
      <div className="gj-app flex max-w-none flex-col" style={{ width, height }}>
        <GarageView garage={GJ_GARAGE} fleet={GJ_FLEET} selected={selected} onSelect={setKey} desk={{ ...gjDesk(spoken), vehicles: frame.vehicles }} plan={GJ_PLAN} player={GJ_PLAYER} busyMark={null} onToggleMark={() => {}} onRoute={() => {}} onOpenGps={() => {}} initialPanel={panel} initialTab={tab} />
      </div>
    </div>
  )
}

const TOWING: ServiceFrame = { ...GJ_FRAME, vehicles: GJ_FRAME.vehicles.map((v) => (v.ref === "r1" ? { ...v, active: true } : v)), job: GJ_JOB }

/** The whole app in its real sizes, and its second-level panels. */
export function GjPlazaChapter() {
  return (
    <>
      <Section id="gj-plaza-completa" kicker="Plaza" title="Pantalla completa" lead={<>Lista, plaza y ficha a 1440 × 762, la altura real de la app.</>}>
        <Sample title="Garaje · 1440 × 762" code="<GarageView />" app="gj" canvas={false} padded={false} col>
          <Plaza width={1440} height={762} />
        </Sample>
      </Section>
      <Section id="gj-plaza-juego" kicker="Plaza" title="Ventana del juego y móvil" lead={<>La hoja mide la caja de la app, no la ventana: 854 × 432 en el juego y una columna en el móvil.</>}>
        <Sample title="En el juego · 854 × 432" code="@container gj (max-height: 560px)" app="gj" canvas={false} padded={false} col>
          <Plaza width={854} height={432} />
        </Sample>
        <Sample title="Móvil · 390 × 796" code="@container gj (max-width: 720px)" app="gj" canvas={false} padded={false} col>
          <Plaza width={390} height={796} />
        </Sample>
      </Section>
      <Section id="gj-plaza-servicios" kicker="Plaza" title="Aparcar y grúa" lead={<>El panel baja un nivel y la plaza deja paso al mapa. La ruta de la grúa no se publica, así que no se dibuja.</>}>
        <Sample title="Aparcar y guardar" code='initialPanel="parking"' app="gj" canvas={false} padded={false} col>
          <Plaza width={1440} height={762} panel="parking" />
        </Sample>
        <Sample title="Grúa en camino" code='initialPanel="tow"' app="gj" canvas={false} padded={false} col>
          <Plaza width={1440} height={762} panel="tow" frame={TOWING} />
        </Sample>
      </Section>
      <Section id="gj-plaza-catalogo" kicker="Plaza" title="Catálogo" lead={<>Los modelos sobre un mismo suelo y a la misma escala.</>}>
        <Sample title="Catálogo" code='initialTab="catalog"' app="gj" canvas={false} padded={false} col>
          <Plaza width={1440} height={762} tab="catalog" />
        </Sample>
      </Section>
    </>
  )
}
