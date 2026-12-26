"use client"

import * as React from "react"
import { GarageNotice } from "@/app/smartrotom/garaje/_components/GarageNotice"
import { KeysPanel } from "@/app/smartrotom/garaje/_components/KeysPanel"
import { ParkingPanel } from "@/app/smartrotom/garaje/_components/ParkingPanel"
import { GjAsk, GjButton, GjIcon, GjStatus } from "@/app/smartrotom/garaje/_components/ui"
import { VehicleList } from "@/app/smartrotom/garaje/_components/VehicleList"
import { Stages } from "@/components/smartrotom/vial"
import { Sample, Section } from "../showcase-shared"
import { GJ_FLEET, GJ_FRAME, GJ_PLAN, GjBench } from "./gj-demo"

const STAGES = [
  { id: "a", title: "De camino" },
  { id: "b", title: "Recogida" },
  { id: "c", title: "Traslado" },
  { id: "d", title: "Entrega" },
]

/** The Garaje primitives in the canonical job order. */
export function GjPrimitivasChapter() {
  const [loading, setLoading] = React.useState(false)
  const [marked, setMarked] = React.useState(true)
  const [asking, setAsking] = React.useState(false)
  const [selected, setSelected] = React.useState(GJ_FLEET[0].key)
  const [markedOnly, setMarkedOnly] = React.useState(false)

  return (
    <>
      <Section id="gj-botones" kicker="Primitivas" title="Botones" lead={<>Una acción principal por panel. Lo que está al lado va con borde y lo que quita algo, en minio.</>}>
        <Sample job="variantes" title="Variantes" code='<GjButton tone="accent|outline|danger" />' app="gj" canvas>
          <GjBench className="!flex-row flex-wrap gap-3">
            <GjButton>Cómo llegar</GjButton>
            <GjButton tone="outline">Quedarme aquí</GjButton>
            <GjButton tone="danger">Cancelar el aviso</GjButton>
          </GjBench>
        </Sample>
        <Sample job="tamanos" title="Tamaños" code="48 px · 38 px en la ventana del juego · wide" app="gj" canvas col>
          <GjBench className="w-full gap-3">
            <GjButton className="self-start">A su medida</GjButton>
            <GjButton wide>Todo el ancho del panel</GjButton>
          </GjBench>
        </Sample>
        <Sample job="estados" title="Estados" code="pressed · disabled · foco visible" app="gj" canvas>
          <GjBench className="!flex-row flex-wrap gap-3">
            <GjButton tone="outline" pressed={marked} onClick={() => setMarked(!marked)}>
              <GjIcon name="flag" />
              {marked ? "Marcado" : "Marcar"}
            </GjButton>
            <GjButton disabled>Pedir la grúa</GjButton>
          </GjBench>
        </Sample>
        <Sample job="cargando" title="Cargando" code="loading · aria-busy · sin doble envío" app="gj" canvas>
          <GjBench>
            <GjButton
              tone="outline"
              loading={loading}
              onClick={() => {
                setLoading(true)
                window.setTimeout(() => setLoading(false), 1200)
              }}
            >
              {loading ? "Guardando…" : "Marcar y esperar"}
            </GjButton>
          </GjBench>
        </Sample>
      </Section>

      <Section id="gj-campos" kicker="Primitivas" title="Campos y selección" lead={<>El único campo de texto es el nombre de quien recibe una llave.</>}>
        <Sample job="campos" title="Prestar una llave" code="<KeysPanel />" app="gj" canvas col>
          <GjBench className="w-full max-w-[384px]">
            <KeysPanel entry={GJ_FLEET[0]} frame={GJ_FRAME} blocked={false} onSend={() => {}} />
          </GjBench>
        </Sample>
        <Sample job="seleccion" title="Lista de vehículos" code="<VehicleList selectedKey markedOnly />" app="gj" canvas col>
          <GjBench className="w-full max-w-[288px]">
            <VehicleList fleet={GJ_FLEET} selectedKey={selected} onSelect={setSelected} markedOnly={markedOnly} onMarkedOnlyChange={setMarkedOnly} />
          </GjBench>
        </Sample>
      </Section>

      <Section id="gj-etiquetas" kicker="Primitivas" title="Etiquetas y paneles" lead={<>Cada estado tiene su marca: punto lleno, aro o cuadrado.</>}>
        <Sample job="etiquetas" title="Estados de un vehículo" code="<GjStatus state />" app="gj" canvas>
          <GjBench className="!flex-row flex-wrap gap-6">
            <GjStatus state="live">Localizado</GjStatus>
            <GjStatus state="lastSeen">Última posición</GjStatus>
            <GjStatus state="stored">Guardado</GjStatus>
            <GjStatus state="review">En revisión</GjStatus>
          </GjBench>
        </Sample>
        <Sample job="paneles" title="Aparcamientos" code="<ParkingPanel />" app="gj" canvas col note="Se elige el aparcamiento. La plaza la asigna el servidor.">
          <GjBench className="w-full max-w-[384px]">
            <ParkingPanel entry={GJ_FLEET[0]} frame={GJ_FRAME} blocked={false} plan={GJ_PLAN} onSend={() => {}} />
          </GjBench>
        </Sample>
      </Section>

      <Section id="gj-dialogo" kicker="Primitivas" title="Diálogo y avisos" lead={<>Prestar, retirar, guardar y sacar preguntan antes. La pregunta ocupa el sitio de los botones del panel.</>}>
        <Sample job="dialogo" title="Pregunta" code="<GjAsk />" app="gj" canvas col>
          <GjBench className="w-full max-w-[384px]">
            {asking ? (
              <GjAsk question="¿Guardar Kyundai Luxon en Puerto?" confirm="Guardar aquí" back="Volver" onConfirm={() => setAsking(false)} onBack={() => setAsking(false)} />
            ) : (
              <GjButton onClick={() => setAsking(true)}>Guardar aquí</GjButton>
            )}
          </GjBench>
        </Sample>
        <Sample job="avisos" title="Respuesta del servidor" code='className="gj-said" data-kind' app="gj" canvas col>
          <GjBench className="w-full max-w-[384px] gap-3">
            <div className="gj-said" data-kind="ok">
              <p>Hecho.</p>
            </div>
            <div className="gj-said" data-kind="denied">
              <p>La plaza ya no está libre.</p>
            </div>
          </GjBench>
        </Sample>
      </Section>

      <Section id="gj-estados" kicker="Primitivas" title="Progreso, carga y vacío" lead={<>Las etapas las confirma el servidor. No hay porcentajes.</>}>
        <Sample job="progreso" title="Etapas del remolque" code="<Stages current />" app="gj" canvas col>
          <GjBench className="w-full">
            <Stages label="Etapas del remolque" stages={STAGES} current={1} />
          </GjBench>
        </Sample>
        <Sample job="vacio" title="Sin vehículos y preparando" code="<GarageNotice />" app="gj" canvas col>
          <GjBench className="w-full gap-4">
            <GarageNotice sign="01" title="Esta plaza espera tu primer vehículo" body="Cuando coloques uno en el mundo quedará a tu nombre y aparecerá aquí." />
            <GarageNotice busy title="Preparando tu garaje" body="Preguntamos al juego dónde está cada vehículo." />
          </GjBench>
        </Sample>
      </Section>
    </>
  )
}
