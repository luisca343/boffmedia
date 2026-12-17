"use client"

import * as React from "react"
import { DestinationsPanel } from "@/app/smartrotom/gps/_components/DestinationsPanel"
import { RoutePreview } from "@/app/smartrotom/gps/_components/RoutePreview"
import { GpButton, GpIconButton, GpMapControl, GpMapTag, GpRouteSummary, GpSearchField } from "@/app/smartrotom/gps/_components/ui"
import { JobGap, Sample, Section } from "../showcase-shared"
import { GP_DEMO_DESTINATIONS, GP_DEMO_NODES, demoRoute } from "./gp-demo"

/** The GPS primitives in the canonical job order. */
export function GpPrimitivasChapter() {
  const [query, setQuery] = React.useState("")
  const [text, setText] = React.useState("Mirad")
  const [selected, setSelected] = React.useState<string | null>(String(GP_DEMO_NODES.mirador))
  const [starting, setStarting] = React.useState(false)
  const route = demoRoute("abierta", GP_DEMO_NODES.sur, GP_DEMO_NODES.mirador)

  return (
    <>
      <Section id="gp-botones" kicker="Primitivas" title="Botones" lead={<>La acción principal ocupa 56 px de alto; los controles de mapa, 52 px.</>}>
        <Sample job="variantes" title="Variantes" code="<GpButton /> · <GpIconButton />" app="gp" canvas>
          <GpButton className="w-auto">Iniciar ruta</GpButton>
          <GpIconButton label="Centrar en mí">
            <span aria-hidden>◎</span>
          </GpIconButton>
          <GpIconButton label="Acercar">
            <span aria-hidden>+</span>
          </GpIconButton>
        </Sample>
        <Sample job="tamanos" title="Tamaños" code="min-h-[56px] · h-[52px]" app="gp" canvas>
          <GpButton className="w-auto">Principal 56 px</GpButton>
          <GpIconButton label="Icono 52 px">
            <span aria-hidden>↑</span>
          </GpIconButton>
        </Sample>
        <Sample job="estados" title="Estados" code="pressed · disabled" app="gp" canvas>
          <GpIconButton label="Vista de lista" pressed>
            <span aria-hidden>☰</span>
          </GpIconButton>
          <GpIconButton label="Vista de mapa">
            <span aria-hidden>◫</span>
          </GpIconButton>
          <GpButton disabled className="w-auto">Destino inválido</GpButton>
        </Sample>
        <Sample job="cargando" title="Cargando" code="loading · aria-busy" app="gp" canvas>
          <GpButton
            className="w-auto"
            loading={starting}
            onClick={() => {
              if (starting) return
              setStarting(true)
              window.setTimeout(() => setStarting(false), 1200)
            }}
          >
            {starting ? "Iniciando…" : "Iniciar ruta"}
          </GpButton>
        </Sample>
      </Section>

      <Section id="gp-campos" kicker="Primitivas" title="Campos y selección" lead={<>El buscador se limpia con el botón o con Esc. Un destino activo y una lista que se recorre con Tab.</>}>
        <Sample job="campos" title="Buscador vacío, con texto y limpiar" code="<GpSearchField />" app="gp" canvas col>
          <div className="w-full max-w-[374px]">
            <GpSearchField id="gp-demo-empty" label="Buscar destino" placeholder="Buscar destino" clearLabel="Borrar búsqueda" value="" onChange={() => {}} />
          </div>
          <div className="w-full max-w-[374px]">
            <GpSearchField id="gp-demo-text" label="Buscar destino" placeholder="Buscar destino" clearLabel="Borrar búsqueda" value={text} onChange={setText} />
          </div>
        </Sample>

        <Sample job="seleccion" title="Destino activo y lista navegable" code="<DestinationsPanel selectedId />" app="gp" canvas>
          <DestinationsPanel
            destinations={GP_DEMO_DESTINATIONS}
            selectedId={selected}
            onSelect={setSelected}
            query={query}
            onQueryChange={setQuery}
            id="gp-demo-list"
            className="flex w-full max-w-[374px] flex-col gap-3 rounded-[29px] bg-gp-paper p-5 text-gp-ink shadow-[0_12px_32px_-14px_rgb(24_55_74/0.6)]"
          />
        </Sample>
      </Section>

      <Section id="gp-etiquetas" kicker="Primitivas" title="Etiquetas y paneles" lead={<>Cada etiqueta lleva su forma además de su color. Resumen con distancia, tiempo y una sola acción.</>}>
        <Sample job="etiquetas" title="Carretera, origen, destino y vía cortada" code="<GpMapTag tone=road|origin|destination|cut />" app="gp" canvas>
          <GpMapTag tone="road">Carretera</GpMapTag>
          <GpMapTag tone="origin">Origen</GpMapTag>
          <GpMapTag tone="destination">Destino</GpMapTag>
          <GpMapTag tone="cut">Vía cortada</GpMapTag>
        </Sample>

        <Sample job="paneles" title="Resumen e información de ruta" code="<RoutePreview />" app="gp" canvas>
          <div className="w-full max-w-[420px]">
            <RoutePreview
              destinationLabel="Mirador"
              distanceBlocks={route?.distance ?? null}
              seconds={route ? Math.ceil(route.distance / 1.2) : null}
              fromLabel="Sur"
              starting={starting}
              onStart={() => {
                setStarting(true)
                window.setTimeout(() => setStarting(false), 1200)
              }}
              onClose={() => {}}
            />
          </div>
        </Sample>
        <Sample title="Control de mapa" code="<GpMapControl />" app="gp" canvas>
          <GpMapControl label="Controles del mapa">
            <GpIconButton label="Acercar">
              <span aria-hidden>+</span>
            </GpIconButton>
            <GpIconButton label="Alejar">
              <span aria-hidden>−</span>
            </GpIconButton>
          </GpMapControl>
          <GpRouteSummary items={[{ label: "Origen", value: "Sur" }]} className="max-w-[240px]" />
        </Sample>
      </Section>

      <Section id="gp-dialogo" kicker="Primitivas" title="Diálogo y avisos" lead={<>Un cambio de ruta sustituye a la anterior sin preguntar.</>}>
        <JobGap app="gp" job="dialogo" />
        <Sample job="avisos" title="Sin ruta, red desactualizada y error de inicio" code="role=status" app="gp" canvas col>
          <p role="status" className="max-w-[420px] rounded-[16px] bg-gp-paper p-4 text-gp-ink">No hay ruta hasta ese destino con la red actual.</p>
          <p role="status" className="max-w-[420px] rounded-[16px] bg-gp-paper p-4 text-gp-ink">La red ha cambiado. Vuelve a calcular la ruta.</p>
          <p role="alert" className="max-w-[420px] rounded-[16px] bg-gp-paper p-4 text-gp-ink">No se pudo iniciar la ruta. Inténtalo de nuevo.</p>
        </Sample>
      </Section>

      <Section id="gp-estados" kicker="Primitivas" title="Progreso, carga y vacío" lead={<>Sin porcentaje: la búsqueda y el cálculo son carga indeterminada.</>}>
        <JobGap app="gp" job="progreso" />
        <Sample job="vacio" title="Red pendiente, sin coincidencias, sin conexión y reintentar" code="estados vacíos" app="gp" canvas col>
          <p className="rounded-[16px] bg-gp-paper p-4 text-gp-ink">La red de carreteras aún no está lista.</p>
          <p className="rounded-[16px] bg-gp-paper p-4 text-gp-ink">Sin coincidencias para esa búsqueda.</p>
          <p className="rounded-[16px] bg-gp-paper p-4 text-gp-ink">Sin conexión con el juego.</p>
          <GpButton className="w-auto">Reintentar</GpButton>
        </Sample>
      </Section>
    </>
  )
}
