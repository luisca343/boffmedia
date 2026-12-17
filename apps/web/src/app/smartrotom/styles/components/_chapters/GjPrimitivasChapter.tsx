"use client"

import * as React from "react"
import { GjButton, GjEmptyState, GjStatus, GjVehicleCard } from "@/app/smartrotom/garaje/_components/ui"
import { VehicleRail } from "@/app/smartrotom/garaje/_components/VehicleRail"
import { VehicleSheet } from "@/app/smartrotom/garaje/_components/VehicleSheet"
import { plotLabel } from "@/app/smartrotom/garaje/_utils/vehicle"
import { JobGap, Sample, Section } from "../showcase-shared"
import { GJ_DEMO_VEHICLES } from "./gj-demo"

/** The Garaje primitives in the canonical job order. Every job is one Sample here, or a JobGap. */
export function GjPrimitivasChapter() {
  const [loading, setLoading] = React.useState(false)
  const [selected, setSelected] = React.useState<string | null>(GJ_DEMO_VEHICLES[0].ref)
  const [markedOnly, setMarkedOnly] = React.useState(false)

  return (
    <>
      <Section id="gj-botones" kicker="Primitivas" title="Botones" lead={<>Tres tonos y dos tamaños. La acción principal mide 58 px; la compacta, 44 px.</>}>
        <Sample job="variantes" title="Variantes" code='<GjButton tone="accent|ink|ghost" />' app="gj" canvas>
          <GjButton tone="accent">Cómo llegar</GjButton>
          <GjButton tone="ink" size="compact">Marcar</GjButton>
          <GjButton tone="ghost" size="compact">Ver ficha</GjButton>
        </Sample>
        <Sample job="tamanos" title="Tamaños" code='size="lg" · size="compact"' app="gj" canvas>
          <GjButton size="lg">Principal 58 px</GjButton>
          <GjButton size="compact">Compacta 44 px</GjButton>
        </Sample>
        <Sample job="estados" title="Estados" code="pressed · disabled · foco visible" app="gj" canvas>
          <GjButton tone="ink" size="compact">Normal</GjButton>
          <GjButton tone="ink" size="compact" pressed>Marcado</GjButton>
          <GjButton tone="accent" disabled>Desactivado</GjButton>
        </Sample>
        <Sample job="cargando" title="Cargando" code="loading · aria-busy · sin doble envío" app="gj" canvas>
          <GjButton
            tone="ink"
            size="compact"
            loading={loading}
            onClick={() => {
              if (loading) return
              setLoading(true)
              window.setTimeout(() => setLoading(false), 1200)
            }}
          >
            {loading ? "Marcando…" : "Marcar y esperar"}
          </GjButton>
        </Sample>
      </Section>

      <Section id="gj-campos" kicker="Primitivas" title="Campos y selección" lead={<>Garaje no tiene campos de texto: la selección es una plaza.</>}>
        <JobGap app="gj" job="campos" />
        <Sample job="seleccion" title="Plaza activa y filtro Mis marcas" code="<VehicleRail selectedRef markedOnly />" app="gj" canvas col>
          <div className="w-full">
            <VehicleRail
              vehicles={GJ_DEMO_VEHICLES}
              selectedRef={selected}
              onSelect={setSelected}
              markedOnly={markedOnly}
              onMarkedOnlyChange={setMarkedOnly}
            />
          </div>
        </Sample>
      </Section>

      <Section id="gj-etiquetas" kicker="Primitivas" title="Etiquetas y paneles" lead={<>Cada estado tiene su icono y su texto.</>}>
        <Sample job="etiquetas" title="Localizado, última ubicación y pendiente" code="<GjStatus tone=live|lastSeen|neutral />" app="gj" canvas>
          <GjStatus tone="live">Localizado</GjStatus>
          <GjStatus tone="lastSeen">Última ubicación conocida</GjStatus>
          <GjStatus tone="neutral">Consultando tus vehículos…</GjStatus>
        </Sample>
        <Sample job="paneles" title="Ticket y tarjeta" code="<GjTicket /> · <GjVehicleCard />" app="gj" canvas>
          <div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[minmax(0,1fr)_auto]">
            <VehicleSheet vehicle={GJ_DEMO_VEHICLES[1]} plot={plotLabel(1)} onRoute={() => {}} onToggleMark={() => {}} />
            <GjVehicleCard
              plot={plotLabel(0)}
              vehicle={GJ_DEMO_VEHICLES[0]}
              statusLabel="Localizado"
              markedLabel="Marcado"
              selected
              onSelect={() => {}}
            />
          </div>
        </Sample>
      </Section>

      <Section id="gj-dialogo" kicker="Primitivas" title="Diálogo y avisos" lead={<>Marcar y quitar son reversibles: no piden confirmación.</>}>
        <JobGap app="gj" job="dialogo" />
        <Sample job="avisos" title="Marca guardada, sin mapa y pérdida de acceso" code="<GjEmptyState notice />" app="gj" canvas col>
          <GjEmptyState notice title="Marca guardada" body="Este coche aparece en Mis marcas." />
          <GjEmptyState notice title="Sin mapa" body="Falta el mapa del mundo. La ficha sigue disponible." />
          <GjEmptyState notice title="Pérdida de acceso" body="Ya no tienes acceso a este coche desde la carretera." />
        </Sample>
      </Section>

      <Section id="gj-estados" kicker="Primitivas" title="Progreso, carga y vacío" lead={<>Sin porcentaje inventado: la carga es indeterminada.</>}>
        <JobGap app="gj" job="progreso" />
        <Sample job="vacio" title="Consultando, sin vehículos, sin marcas y desconectado" code="<GjEmptyState />" app="gj" canvas col>
          <GjEmptyState notice title="Consultando tus vehículos…" />
          <GjEmptyState title="Aún no tienes vehículos" body="Consigue un coche y aparecerá aquí." />
          <GjEmptyState title="Sin marcas" body="Marca un coche para verlo en esta lista." />
          <GjEmptyState notice title="Sin conexión con el juego" body="Abre SmartRotom dentro de Minecraft para ver tu garaje." action={<GjButton tone="ink" size="compact">Reintentar</GjButton>} />
        </Sample>
      </Section>

    </>
  )
}
