"use client"

import * as React from "react"
import {
  Button,
  Chip,
  Dialog,
  Empty,
  Facts,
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
import { Stages } from "@/components/smartrotom/vial"
import { Sample, Section } from "../showcase-shared"
/**
 * The Gobierno primitives in the canonical job order. Every job is one Sample here: the Boletín kit's own
 * controls. What only the roads use has its own chapter.
 */
export function GbPrimitivasChapter() {
  const [loading, setLoading] = React.useState(false)
  const [tab, setTab] = React.useState("plano")
  const [scope, setScope] = React.useState("both")
  const [layers, setLayers] = React.useState({ inventario: true, incidencias: false, obras: true })
  const [name, setName] = React.useState("Costa de Teras")
  const [code, setCode] = React.useState("W-34-LARGO")
  const [category, setCategory] = React.useState("nacional")
  // The dialog opens first, so the catalogue shows the confirmation itself. Esc closes it.
  const [dialog, setDialog] = React.useState(true)
  const [reason, setReason] = React.useState("")
  const [flash, setFlash] = React.useState<string | null>(null)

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
                { id: "plano", label: "Plano" },
                { id: "vias", label: "Vías" },
                { id: "senales", label: "Señales" },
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

      <Section id="gb-etiquetas" kicker="Primitivas" title="Etiquetas y paneles" lead={<>Cada estado se dice con texto, además del color. La ficha reúne el estado y su motivo.</>}>
        <Sample job="etiquetas" title="Tonos de etiqueta" code='<Tag tone="ok|bad|pend|live|neu" />' app="gb" canvas>
          <Tag tone="ok">Abierto</Tag>
          <Tag tone="bad">Cortado</Tag>
          <Tag tone="pend">En pausa</Tag>
          <Tag tone="live">Programada</Tag>
          <Tag tone="neu">Cancelada</Tag>
        </Sample>
        <Sample job="paneles" title="Ficha" code="<Facts /> · <Section />" app="gb" canvas>
          <div className="w-full border border-solid p-4" style={{ borderColor: "var(--h)", background: "var(--p)" }}>
            <p className="kick">Tramo</p>
            <h4 className="h2" style={{ margin: "4px 0 10px" }}>Rotonda Sur – Villa Oeste</h4>
            <Facts items={[{ label: "Longitud", value: "2,9 km" }, { label: "Límite pedido", value: "60 km/h" }, { label: "Titular", value: "Gobierno de Teras" }]} />
          </div>
        </Sample>
      </Section>

      <Section id="gb-dialogo" kicker="Primitivas" title="Diálogo y avisos" lead={<>El diálogo nombra lo que se cambia y pide el motivo. Nada se aplica hasta confirmar.</>}>
        <Sample job="dialogo" title="Confirmación con motivo" code="<Dialog okTone=dan />" app="gb" canvas col>
          <div className="relative flex min-h-[420px] w-full flex-wrap content-start gap-3">
            <Button tone="dan" onClick={() => setDialog(true)}>Cerrar el tramo</Button>
            {dialog && (
              <Dialog
                kicker="W-34 · 2,9 km"
                title="Cerrar Rotonda Sur – Villa Oeste"
                okLabel="Cerrar el tramo"
                okTone="dan"
                onClose={() => setDialog(false)}
                onOk={() => {
                  setDialog(false)
                  setFlash("Tramo cerrado.")
                  setReason("")
                }}
              >
                <TextField label="Motivo" value={reason} onChange={setReason} hint="Hasta 32 caracteres." maxLength={32} />
              </Dialog>
            )}
          </div>
        </Sample>
        <Sample job="avisos" title="Aviso, solo lectura y conflicto de versión" code="<Flash /> · role=alert" app="gb" canvas col>
          <div className="flex w-full flex-col gap-3">
            {flash && <Flash message={flash} onClose={() => setFlash(null)} autoCloseMs={0} />}
            <Why icon="lock">Solo lectura: tu cargo no permite cambiar la red.</Why>
            <p role="alert" style={{ margin: 0, color: "var(--bad)" }}>
              La red cambió desde que la leíste. Se ha recargado: revisa el cierre antes de confirmarlo.
            </p>
            <Button tone="qui" onClick={() => setFlash("Acción registrada.")}>
              Mostrar aviso de resultado
            </Button>
          </div>
        </Sample>
      </Section>

      <Section id="gb-progreso" kicker="Primitivas" title="Progreso, carga y vacío" lead={<>El progreso de una obra son sus etapas confirmadas. No hay porcentajes inventados: si no hay medida, no hay barra.</>}>
        <Sample job="progreso" title="Etapas de un parte" code="<Stages vertical />" app="gb" canvas col>
          <Stages
            vertical
            label="Qué falta para cerrarlo"
            current={2}
            stages={[
              { id: "reported", title: "Parte abierto" },
              { id: "review", title: "Revisión" },
              { id: "work", title: "Obra O-7", detail: "En marcha · Retirar la roca y rehacer el firme" },
              { id: "solved", title: "Resuelto", detail: "Cuando termine la obra." },
            ]}
          />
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

