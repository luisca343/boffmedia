"use client"

import * as React from "react"
import {
  Button,
  Chip,
  Empty,
  Flash,
  IconButton,
  LoadError,
  SelectField,
  Seg,
  Skeleton,
  Tabs,
  Tag,
  TextField,
  Why,
} from "@/app/smartrotom/gobierno/_components/boletin"
import { AuditDiff } from "@/app/smartrotom/gobierno/_components/administracion/viaria/ui/AuditDiff"
import { ClosureReview } from "@/app/smartrotom/gobierno/_components/administracion/viaria/ui/ClosureReview"
import { RestrictionList } from "@/app/smartrotom/gobierno/_components/administracion/viaria/ui/RestrictionList"
import { RoadLegend } from "@/app/smartrotom/gobierno/_components/administracion/viaria/ui/RoadLegend"
import { RoadStatus } from "@/app/smartrotom/gobierno/_components/administracion/viaria/ui/RoadStatus"
import { WorkStages } from "@/app/smartrotom/gobierno/_components/administracion/viaria/ui/WorkStages"
import { segmentStatus } from "@/app/smartrotom/gobierno/_utils/viaria/status"
import { closingFor } from "@/app/smartrotom/gobierno/_utils/viaria/causes"
import { Sample, Section } from "../showcase-shared"
import { GB_DEMO } from "./gb-demo"

const NET = GB_DEMO.network
const nodeName = (id: string) => NET.nodes.find((n) => n.id === id)?.name ?? id
const segmentOf = (id: string) => NET.segments.find((s) => s.id === id)
const label = (segmentId: string) => {
  const s = segmentOf(segmentId)
  return s ? `${nodeName(s.from)} – ${nodeName(s.to)}` : segmentId
}

/**
 * The Gobierno primitives in the canonical job order. Every job is one Sample here: the Boletín kit's own
 * controls, and the road components with synthetic data from the 84 prototype (GB_DEMO, never production).
 */
export function GbPrimitivasChapter() {
  const [loading, setLoading] = React.useState(false)
  const [tab, setTab] = React.useState("red")
  const [scope, setScope] = React.useState("both")
  const [layers, setLayers] = React.useState({ inventario: true, incidencias: false, obras: true })
  const [name, setName] = React.useState("Costa de Teras")
  const [code, setCode] = React.useState("W-34-LARGO")
  const [category, setCategory] = React.useState("nacional")
  // The closure review opens first, so the catalogue shows the confirmation itself. Esc closes it.
  const [dialog, setDialog] = React.useState<null | "close" | "open">("close")
  const [reason, setReason] = React.useState("")
  const [flash, setFlash] = React.useState<string | null>(null)

  const segClose = "s1"
  const segOpen = "s7"

  return (
    <>
      <Section id="gb-botones" kicker="Primitivas" title="Botones" lead={<>Tres tonos y dos tamaños. La acción de cerrar lleva el tono de peligro; la de cancelar, el de texto.</>}>
        <Sample job="variantes" title="Variantes" code='tone="pri|civ|qui|dan"' app="gb" canvas>
          <Button tone="pri">Guardar</Button>
          <Button tone="civ">Confirmar</Button>
          <Button tone="qui">Cancelar</Button>
          <Button tone="dan">Cerrar tramo</Button>
        </Sample>
        <Sample job="tamanos" title="Tamaños" code='size="lg|sm" · IconButton con etiqueta' app="gb" canvas>
          <Button tone="pri" size="lg">Reabrir el tramo</Button>
          <Button tone="pri">Normal</Button>
          <Button tone="qui" size="sm">Ver expediente</Button>
          <IconButton icon="close" label="Cerrar el panel" />
        </Sample>
        <Sample job="estados" title="Estados" code="disabled + <Why> · foco visible" app="gb" canvas>
          <Button tone="pri">Normal</Button>
          <Button tone="pri" disabled aria-describedby="gb-motivo-permiso">
            Cerrar tramo
          </Button>
          <Why id="gb-motivo-permiso" icon="lock">Requiere nivel 2 de operador</Why>
        </Sample>
        <Sample job="cargando" title="Cargando" code="loading · aria-busy · un solo envío" app="gb" canvas>
          <Button
            tone="pri"
            loading={loading}
            onClick={() => {
              if (loading) return
              setLoading(true)
              window.setTimeout(() => setLoading(false), 1200)
            }}
          >
            {loading ? "Guardando…" : "Guardar y esperar"}
          </Button>
        </Sample>
      </Section>

      <Section id="gb-campos" kicker="Primitivas" title="Campos y selección" lead={<>Campos con etiqueta visible, pista y error en texto. La selección es por pestañas, opción única o capas.</>}>
        <Sample job="campos" title="Nombre, código y categoría" code="<TextField /> · <SelectField />" app="gb" canvas col>
          <div className="grid w-full gap-4 md:grid-cols-2">
            <TextField label="Nombre de la vía" value={name} onChange={setName} hint="Hasta 32 caracteres" maxLength={32} />
            <TextField label="Código" value={code} onChange={setCode} error="Máximo 10 caracteres" />
            <SelectField
              label="Categoría"
              value={category}
              onChange={setCategory}
              options={[
                { value: "autopista", label: "Autopista" },
                { value: "nacional", label: "Nacional" },
                { value: "comarcal", label: "Comarcal" },
                { value: "rural", label: "Rural" },
                { value: "urbana", label: "Urbana" },
              ]}
            />
          </div>
        </Sample>
        <Sample job="seleccion" title="Pestañas, sentido y capas" code="<Tabs /> · <Seg /> · <Chip pressed />" app="gb" canvas col>
          <div className="flex w-full flex-col gap-4">
            <Tabs
              label="Vistas de red viaria"
              idBase="gb-muestra"
              value={tab}
              onChange={setTab}
              items={[
                { id: "red", label: "Plano" },
                { id: "carreteras", label: "Carreteras" },
                { id: "inventario", label: "Inventario" },
              ]}
            />
            <Seg
              label="Sentido del cierre"
              value={scope}
              onChange={setScope}
              options={[
                { id: "both", label: "Ambos sentidos" },
                { id: "ab", label: "A → B" },
                { id: "ba", label: "B → A" },
              ]}
            />
            <div className="flex flex-wrap gap-2" role="group" aria-label="Capas del plano">
              {(["inventario", "incidencias", "obras"] as const).map((k) => (
                <Chip key={k} pressed={layers[k]} onClick={() => setLayers((prev) => ({ ...prev, [k]: !prev[k] }))}>
                  {k === "inventario" ? "Inventario" : k === "incidencias" ? "Incidencias" : "Obras"}
                </Chip>
              ))}
            </div>
          </div>
        </Sample>
      </Section>

      <Section id="gb-etiquetas" kicker="Primitivas" title="Etiquetas y paneles" lead={<>Cada estado de un tramo se dice con texto e icono. La ficha reúne el estado y todas sus causas, cada una con su motivo.</>}>
        <Sample job="etiquetas" title="Abierto, cerrado, corte, pausa y pendiente" code="<RoadStatus status=… />" app="gb" canvas col>
          <div className="flex flex-wrap gap-2">
            <RoadStatus status="open" />
            <RoadStatus status="closed" />
            <RoadStatus status="cut" />
            <RoadStatus status="paused" />
            <RoadStatus status="pending" />
          </div>
          <RoadLegend />
        </Sample>
        <Sample job="paneles" title="Ficha de tramo con sus causas" code="<RestrictionList causes=… />" app="gb" canvas>
          <div className="w-full border border-solid p-4" style={{ borderColor: "var(--h)", background: "var(--p)" }}>
            <p className="kick">Tramo · Costa de Teras</p>
            <h4 className="h2" style={{ margin: "4px 0 10px" }}>
              {label("s6")}
            </h4>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <RoadStatus status={segmentStatus(NET, "s6")} />
              <Tag tone="neu">W-08</Tag>
            </div>
            <RestrictionList causes={closingFor(NET, "s6", "ab")} />
          </div>
        </Sample>
      </Section>

      <Section id="gb-dialogo" kicker="Primitivas" title="Diálogo y avisos" lead={<>El cierre se confirma en un diálogo que nombra el tramo, los extremos, el sentido, el motivo y la versión. Nada se aplica al previsualizar.</>}>
        <Sample job="dialogo" title="Cierre y reapertura con revisión" code="<ClosureReview mode=close|open />" app="gb" canvas col>
          <div className="relative flex min-h-[420px] w-full flex-wrap content-start gap-3">
            <Button tone="dan" onClick={() => setDialog("close")}>Cerrar Rotonda Sur – Villa Oeste</Button>
            <Button tone="pri" onClick={() => setDialog("open")}>Reabrir Faro – Puerto</Button>
            {dialog === "close" && (
              <ClosureReview
                mode="close"
                title={label(segClose)}
                ends={[nodeName(segmentOf(segClose)?.from ?? ""), nodeName(segmentOf(segClose)?.to ?? "")]}
                directions="Ambos sentidos"
                scope="Tramo completo"
                version={NET.version}
                reason={reason}
                onReasonChange={setReason}
                remaining={[]}
                onCancel={() => setDialog(null)}
                onConfirm={() => {
                  setDialog(null)
                  setFlash("Tramo cerrado. Versión 18.")
                  setReason("")
                }}
              />
            )}
            {dialog === "open" && (
              <ClosureReview
                mode="open"
                title={label(segOpen)}
                ends={[nodeName(segmentOf(segOpen)?.from ?? ""), nodeName(segmentOf(segOpen)?.to ?? "")]}
                directions="Ambos sentidos"
                scope="Tramo completo"
                version={NET.version}
                reason={reason}
                onReasonChange={setReason}
                remaining={closingFor(NET, segOpen, "ab")}
                cutRemains
                onCancel={() => setDialog(null)}
                onConfirm={() => setDialog(null)}
              />
            )}
          </div>
          <div className="mt-4 w-full border border-solid p-4" style={{ borderColor: "var(--h)" }}>
            <p className="kick" style={{ marginBottom: 8 }}>Registro de la última actuación · versión {NET.audit.at(-1)?.version}</p>
            <AuditDiff changes={NET.audit.at(-1)?.changes ?? []} />
          </div>
        </Sample>
        <Sample job="avisos" title="Aviso, solo lectura y conflicto de versión" code="<Flash /> · role=alert" app="gb" canvas col>
          <div className="flex w-full flex-col gap-3">
            {flash && <Flash message={flash} onClose={() => setFlash(null)} autoCloseMs={0} />}
            <Why icon="lock">Solo lectura: tu cargo no permite cambiar la red.</Why>
            <p role="alert" style={{ margin: 0, color: "var(--bad)" }}>
              Versión 16 obsoleta: la red está en la 17. Revisa el tramo antes de confirmar.
            </p>
            <p role="status" style={{ margin: 0, color: "var(--pend)" }}>
              Cerrar Faro – Puerto dejaría sin ruta a Faro. Revisa las alternativas antes de aplicar.
            </p>
            <Button tone="qui" onClick={() => setFlash("Acción registrada. Versión 18.")}>
              Mostrar aviso de resultado
            </Button>
          </div>
        </Sample>
      </Section>

      <Section id="gb-progreso" kicker="Primitivas" title="Progreso, carga y vacío" lead={<>El progreso de una obra son sus etapas confirmadas. No hay porcentajes inventados: si no hay medida, no hay barra.</>}>
        <Sample job="progreso" title="Etapas de una obra" code="<WorkStages state=… closes />" app="gb" canvas col>
          <div className="flex w-full flex-col gap-4">
            <WorkStages state="active" closes />
            <WorkStages state="cancelled" closes={false} />
          </div>
        </Sample>
        <Sample job="vacio" title="Esqueleto, vacío, error y reintento" code="<Skeleton /> · <Empty /> · <LoadError />" app="gb" canvas col>
          <div className="grid w-full gap-4 md:grid-cols-3">
            <Skeleton />
            <Empty title="Sin tramos" body="La red no tiene tramos todavía." action={{ label: "Añadir tramo", onClick: () => {} }} />
            <LoadError onRetry={() => {}} />
          </div>
        </Sample>
      </Section>
    </>
  )
}

