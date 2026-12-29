"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Badge, Button, DropZone, FeatureToggle, Field, Icon, Input, Modal, PackListItem, SearchInput, SelectCard, StatusTag, Table, toast, VersionCard, VersionRow } from "@boffmedia/ui"
import { StatusChip } from "@/components/boffmedia/ui/events"
import { MONO_LABEL, Sample, Section } from "../showcase-shared"
import { AV_CHART_C, DEMO_MEMBERS, DEMO_PIPELINE, aiCurve, demoDate } from "../showcase-data"
import {
  AvAction,
  AvAlert,
  AvAttention,
  AvCell,
  AvJobStatusTag,
  AvMoreMenu,
  AvProgressBar,
  AvRowActions,
  AvStateIcon,
} from "@/app/(boffmedia)/admin/_components/ui/av-kit"
import { AV_FORM, AvFormActions, AvFrame, AvGroup, AvSidePanel, AvToolbar } from "@/app/(boffmedia)/admin/_components/ui/av-frame"
import { EVENT_TAG, RELEASE_TAG } from "@/app/(boffmedia)/admin/_components/ui/av-status"
import {
  AvChartFrame,
  AvDataGrid,
  AvDist,
  AvGpuBar,
  AvLegend,
  AvPipeline,
  AvResourceRow,
  AvSplitBar,
  MemberRow,
  RowActions,
} from "@/app/(boffmedia)/admin/_components/ui/av-data"

const MES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"]
function fmtDemo(iso: string): string {
  const d = new Date(iso)
  return `${d.getDate()} ${MES[d.getMonth()]}`
}

export function AdminChapter() {
  const [confirm, setConfirm] = React.useState(false)
  const [panel, setPanel] = React.useState(false)
  const [query, setQuery] = React.useState("")
  return (
    <>
      <Section
        id="admframe"
        kicker="Admin"
        title="Marco y panel lateral"
        lead={<>El chasis de cada sección: <code>AvFrame</code> deja fija la cabecera (título, recuentos como texto y un solo botón naranja) y el cuerpo se desplaza con la página: un solo scroll. Con <code>flush</code>, la sección mide justo la ventana y desplazan sus paneles. Crear y editar se hace en <code>AvSidePanel</code>, sin tapar la lista. Por debajo de lg el panel ocupa toda la sección.</>}
        states={{ none: "compuesto", see: "botones" }}
      >
        <Sample title="Lista con panel" code="<AvFrame title meta actions side> · <AvToolbar> · <AvSidePanel>" col>
          <div className="bm-scroll flex h-[30rem] w-full flex-col overflow-y-auto border border-solid border-line [--av-vh:30rem]">
            <AvFrame
              title="Eventos"
              meta={<><span>12 eventos</span><span>2 activos</span></>}
              actions={<Button variant={panel ? "default" : "pri"} icon="plus" onClick={() => setPanel(true)}>Nuevo</Button>}
              side={
                <AvSidePanel open={panel} onClose={() => setPanel(false)} title="Nuevo evento">
                  <form className={AV_FORM} onSubmit={(e) => { e.preventDefault(); setPanel(false) }}>
                    <Field label="Título"><Input placeholder="Copa Esmeralda" /></Field>
                    <AvFormActions submitLabel="Crear" onCancel={() => setPanel(false)} />
                  </form>
                </AvSidePanel>
              }
            >
              <AvToolbar>
                <SearchInput value={query} onChange={setQuery} placeholder="Buscar evento…" />
              </AvToolbar>
              <DemoEventTable query={query} />
            </AvFrame>
          </div>
        </Sample>
        <Sample title="Grupo" code="<AvGroup title description action>" col note={<>Una cabecera sobre una línea. Nunca una caja dentro de otra.</>}>
          <div className="w-full">
            <AvGroup title="Ciclo de vida" description="Solo un evento activo puede abrir su randomizer." action={<StatusTag icon="play" tone="ok">Activo</StatusTag>}>
              <p className="mt-3 text-14 text-txt-muted">El contenido va directamente debajo.</p>
            </AvGroup>
          </div>
        </Sample>
      </Section>

      <Section
        id="admstatus"
        kicker="Admin"
        title="Estados"
        lead={<>Lo normal es un icono o un <code>StatusTag</code> gris. Solo lleva color lo que pide atención o está pasando ahora. Las parejas de icono y tono viven en <code>av-status</code>, para que un mismo estado se vea igual en toda la administración. <code>AvPipeline</code> es la tira de fases del sistema de IA, con datos de ejemplo. [aplazado]</>}
        states={[
          { state: "interactive", children: <AvPipeline stages={DEMO_PIPELINE.slice(0, 3)} onNav={() => {}} /> },
          { state: "current", label: "Fase actual", children: <AvPipeline stages={DEMO_PIPELINE.slice(0, 3)} current="ai-pretrain" onNav={() => {}} /> },
        ]}
        statesSize="lg"
      >
        <Sample title="Estado con texto" code="<StatusTag {...RELEASE_TAG.draft}>">
          <StatusTag {...RELEASE_TAG.draft}>Borrador</StatusTag>
          <StatusTag {...RELEASE_TAG.rolling}>Desplegando</StatusTag>
          <StatusTag {...RELEASE_TAG.published}>Publicada</StatusTag>
          <StatusTag {...EVENT_TAG.active}>Activo</StatusTag>
          <StatusTag {...EVENT_TAG.completed}>Completado</StatusTag>
        </Sample>
        <Sample title="Estado como icono" code="<AvStateIcon icon label tone>" note={<>El texto sale al pasar por encima y lo leen los lectores de pantalla.</>}>
          <AvStateIcon icon="lock" label="Privado" />
          <AvStateIcon icon="globe" label="Público" />
          <AvStateIcon icon="eyeOff" label="Sin publicar" tone="warn" />
        </Sample>
        <Sample title="Pipeline" code="<AvPipeline stages current onNav>" col>
          <div className="w-full">
            <AvPipeline stages={DEMO_PIPELINE} current="ai-pretrain" onNav={() => {}} />
          </div>
        </Sample>
        <Sample title="Atención" code="<AvAttention items empty>" col note={<>Lo que necesita a una persona, cada cosa con el clic que empieza a arreglarla. La lista vacía también es un resultado y lo dice.</>}>
          <div className="w-full max-w-[35rem] grid gap-4">
            <AvAttention
              items={[
                { id: 1, tone: "error", text: "2 partidas están en disputa.", action: { label: "Ver partidas", onClick: () => {} } },
                { id: 2, tone: "warning", text: "3 inscritos no han completado los pasos de entrada.", action: { label: "Ver participantes", onClick: () => {} } },
                { id: 3, tone: "info", text: "El cupo se cierra en 6 horas." },
              ]}
              empty="Todo en orden."
            />
            <AvAttention items={[]} empty="Todo en orden: nada requiere tu intervención ahora mismo." />
          </div>
        </Sample>
      </Section>

      <Section
        id="admrow"
        kicker="Admin"
        title="Filas y miembros"
        lead={<>La fila de recurso (icono recortado + título + subtítulo mono + acciones) puebla todo el CRUD del Portal. <code>MemberRow</code> es su especialización para la moderación: avatar, roles, estado y acciones rápidas. Datos de ejemplo. [aplazado]</>}
        states={[
          { state: "interactive", children: <RowActions onEdit={() => {}} onDelete={() => {}} /> },
        ]}
      >
        <Sample title="Fila de recurso" code=".av-row + <RowActions>" col>
          <div className="grid w-full gap-2">
            <AvResourceRow
              icon="trophy"
              title={<>Torneo Wingull 2<StatusChip tone="live" label="En curso" /></>}
              sub={`VGC · Evento · ${fmtDemo(demoDate(-1))} · 96 insc.`}
              actions={<RowActions onEdit={() => {}} onDelete={() => {}} />}
            />
          </div>
        </Sample>
        <Sample title="Fila de miembro" code="<MemberRow member onView onMute onBan>" col>
          <div className="grid w-full gap-2">
            {DEMO_MEMBERS.map((m) => (
              <MemberRow key={m.id} member={m} onView={() => {}} onMute={() => {}} onBan={() => {}} />
            ))}
          </div>
        </Sample>
      </Section>

      <Section
        id="admtable"
        kicker="Admin"
        title="Tabla y datos"
        lead={<><code>AvDataGrid</code> extiende la tabla del sistema con ordenación por columna: pulsa una cabecera ordenable para alternar asc / desc. Celdas alineadas a la derecha para cifras en mono.</>}
        states={{ none: "compuesto", see: "datos" }}
      >
        <Sample title="Tabla ordenable" code="<AvDataGrid columns rows>" col>
          <div className="w-full">
            <AvDataGrid
              columns={[
                { key: "name", label: "Pokémon", name: true, sortable: true },
                { key: "reg", label: "Regulación" },
                { key: "usage", label: "Uso", align: "right", sortable: true, sortValue: (r) => parseFloat(String(r.usage)) },
              ]}
              rows={[
                { id: 1, name: "Incineroar", reg: "Reg I", usage: "51.2%" },
                { id: 2, name: "Flutter Mane", reg: "Reg I", usage: "44.8%" },
                { id: 3, name: "Rillaboom", reg: "Reg I", usage: "38.1%" },
              ]}
            />
          </div>
        </Sample>
      </Section>

      <Section
        id="admchart"
        kicker="Admin"
        title="Gráficas y barras"
        lead={<>Toda la telemetría del control-room: <code>AvChartFrame</code> (líneas responsivas con ejes), <code>AvSplitBar</code> (victoria/derrota), <code>AvGpuBar</code> (utilización) y <code>AvDist</code> (distribución). Datos de ejemplo. [aplazado]</>}
        states={{ none: "solo-lectura" }}
      >
        <Sample title="Gráfica de líneas" code="<AvChartFrame lines yFmt xLabels>" col>
          <div className="w-full">
            <div className="mb-2.5">
              <AvLegend items={[{ label: "train", color: AV_CHART_C.train }, { label: "val", color: AV_CHART_C.val, dash: true }]} />
            </div>
            <AvChartFrame
              height={150}
              yMin={1.2}
              yMax={4.2}
              yFmt={(v) => v.toFixed(1)}
              xLabels={["0", "60k", "120k", "180k", "240k"]}
              lines={[
                { values: aiCurve(50, 4.1, 1.42, 0.05, 2), color: AV_CHART_C.train, width: 2.2 },
                { values: aiCurve(50, 4.0, 1.58, 0.06, 5), color: AV_CHART_C.val, width: 1.8, dashed: true },
              ]}
            />
          </div>
        </Sample>
        <Sample title="Barras" code="<AvSplitBar> · <AvGpuBar> · <AvDist>" col>
          <div className="grid w-full gap-4">
            <div className="flex items-center gap-3">
              <span className={cn(MONO_LABEL, "w-[5.625rem] shrink-0")}>Win / loss</span>
              <div className="flex-1">
                <AvSplitBar win={73} loss={27} height={9} />
              </div>
            </div>
            <div>
              <AvGpuBar name="A100·0" pct={96} temp={71} />
              <AvGpuBar name="A100·1" pct={88} temp={66} />
            </div>
            <AvDist
              rows={[
                { label: "Scarlet/Violet", value: 2180000, color: "var(--accent)" },
                { label: "Champions", value: 214000, color: "var(--info)" },
                { label: "SwSh (legacy)", value: 106000, color: "var(--line-dim)" },
              ]}
            />
          </div>
        </Sample>
      </Section>

      <Section
        id="admfeedback"
        kicker="Admin"
        title="Avisos y diálogo"
        lead={<>La capa de feedback del portal: <code>AvAlert</code> en cuatro tonos, con barra de acento a la izquierda y corte de etiqueta. El toaster y el diálogo del handoff se cubren con los primitivos <code>toast()</code> y <code>Modal</code> del sistema.</>}
        states={{ none: "compuesto", see: "menus" }}
      >
        <Sample title="Alertas" code="<AvAlert tone title>" col>
          <div className="w-full grid gap-3">
            <AvAlert tone="info" title="Borrador sin publicar">Este evento no es visible para la comunidad hasta que lo publiques.</AvAlert>
            <AvAlert tone="ok" title="Cambios guardados">La clasificación se recalculó con los nuevos resultados.</AvAlert>
            <AvAlert tone="warn" title="Faltan datos">Añade la fecha de inicio antes de publicar.</AvAlert>
            <AvAlert tone="bad" title="No se pudo guardar">Revisa la conexión e inténtalo de nuevo.</AvAlert>
          </div>
        </Sample>
        <Sample title="Toast y diálogo" code="toast() · <Modal>" note={<>El toaster imperativo y el diálogo del handoff se cubren con los primitivos del sistema <code>toast()</code> y <code>Modal</code> (ya mostrados en Primitivas · Menús y avisos).</>}>
          <Button icon="bell" onClick={() => toast({ tone: "ok", title: "Cambios guardados", msg: "La clasificación se recalculó." })}>Lanzar aviso</Button>
          <Button variant="danger" icon="trash" onClick={() => setConfirm(true)}>Confirmar borrado</Button>
        </Sample>
      </Section>

      <Section
        id="admjobs"
        kicker="Admin"
        title="Trabajos y progreso"
        lead={<>Componentes para operaciones de larga duración: <code>AvProgressBar</code> para el progreso y <code>AvJobStatusTag</code> para el estado.</>}
        states={{ none: "compuesto", see: "botones" }}
      >
        <Sample title="Barra de progreso" code="<AvProgressBar value max tone label>" col>
          <div className="w-full grid gap-4">
            <div>
              <p className="mb-2 text-12 text-txt-dim">Progreso (predeterminado)</p>
              <AvProgressBar value={65} max={100} label="65/100" />
            </div>
            <div>
              <p className="mb-2 text-12 text-txt-dim">En ejecución (accent)</p>
              <AvProgressBar value={42} max={100} tone="accent" label="42/100" />
            </div>
            <div>
              <p className="mb-2 text-12 text-txt-dim">Completado (ok)</p>
              <AvProgressBar value={100} max={100} tone="ok" label="100/100" />
            </div>
            <div>
              <p className="mb-2 text-12 text-txt-dim">Error (bad)</p>
              <AvProgressBar value={23} max={100} tone="bad" label="Error en 23/100" />
            </div>
          </div>
        </Sample>
        <Sample title="Estados de trabajo" code="<AvJobStatusTag status>" col>
          <div className="flex flex-wrap gap-2">
            <AvJobStatusTag status="idle" />
            <AvJobStatusTag status="queued" />
            <AvJobStatusTag status="running" />
            <AvJobStatusTag status="done" />
            <AvJobStatusTag status="error" />
            <AvJobStatusTag status="cancelled" />
          </div>
        </Sample>
      </Section>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Confirmar borrado" size="sm">
        <p className="text-14/[1.5] text-txt-muted">
          ¿Seguro que quieres eliminar <strong className="text-txt">Torneo Wingull 2</strong>? Esta acción no se puede deshacer.
        </p>
        <div className="mt-[1.125rem] flex justify-end gap-2.5">
          <Button variant="ghost" size="sm" onClick={() => setConfirm(false)}>Cancelar</Button>
          <Button
            variant="danger"
            size="sm"
            icon="trash"
            onClick={() => {
              setConfirm(false)
              toast({ tone: "bad", title: "Recurso eliminado", msg: "Torneo Wingull 2" })
            }}
          >
            Eliminar
          </Button>
        </div>
      </Modal>

      <Section
        id="packlistitem"
        kicker="Admin"
        title="Elemento de pack"
        lead={<><code>&lt;PackListItem&gt;</code> es un botón que muestra un paquete en formato de fila seleccionable — con media, nombre, una línea de contexto y los estados como iconos al final.</>}
        statesSize="md"
        states={[
          { state: "interactive", children: <PackListItem media={<Icon name="cube" size={16} />} name="Modpack Custom" meta="Minecraft · hace 1 día" trailing={<Icon name="lock" size={16} />} /> },
          { state: "selected", children: <PackListItem selected media={<Icon name="cube" size={16} />} name="Modpack Custom" meta="Minecraft · hace 1 día" trailing={<Icon name="lock" size={16} />} /> },
        ]}
      >
        <Sample title="Seleccionado y sin seleccionar" code="<PackListItem selected>" col grid>
          <PackListItem
            selected
            media={<Icon name="cube" size={18} />}
            name="Minecraft: Java Edition"
            meta="Minecraft · hace 1 día"
            trailing={<Icon name="globe" size={16} className="text-txt-muted" />}
          />
          <PackListItem
            media={<Icon name="cube" size={18} />}
            name="Modpack Custom"
            meta="Minecraft · sin publicar"
            trailing={<>
              <Icon name="eyeOff" size={16} className="text-warn" />
              <Icon name="lock" size={16} className="text-txt-muted" />
            </>}
          />
          <PackListItem
            media={<Icon name="handheld" size={18} />}
            name="Copa Esmeralda"
            meta="Emulador · hace 9 días"
            trailing={<Icon name="key" size={16} className="text-txt-muted" />}
          />
        </Sample>
      </Section>

      <Section
        id="versions"
        kicker="Admin"
        title="Versiones"
        lead={<><code>&lt;VersionRow&gt;</code> es una fila compacta con estado, versión, insignias y acciones. <code>&lt;VersionCard&gt;</code> es su variante de tarjeta estructurada con notas opcionales.</>}
        states={{ none: "compuesto", see: "botones" }}
      >
        <Sample title="VersionRow · estados" code="VersionRow · live|draft" col>
          <div className="w-full max-w-full overflow-x-auto"><div className="grid min-w-[40rem] gap-3">
            <VersionRow
              status="live"
              statusIcon={<Icon name="check" size={16} />}
              version="1.21.1"
              badges={
                <div className="flex gap-1">
                  <Badge tone="ok">Publicada</Badge>
                  <Badge tone="accent">Última</Badge>
                </div>
              }
              meta="Fabric 0.16 · 40 archivos"
              date="14 Jun 2026"
              actions={<Button voice="quiet" variant="ghost" size="sm" icon="copy">Clonar</Button>}
            />
            <VersionRow
              status="draft"
              statusIcon={<Icon name="layers" size={16} />}
              version="1.21.2"
              badges={<Badge tone="accent">Borrador</Badge>}
              meta="Fabric 0.17 · 42 archivos"
              date="18 Jun 2026"
              actions={
                <div className="flex gap-1">
                  <Button voice="quiet" variant="ghost" size="sm" icon="edit">Editar</Button>
                  <Button voice="quiet" variant="ghost" size="sm" icon="trash">Borrar</Button>
                  <Button voice="quiet" variant="ghost" size="sm">Publicar</Button>
                </div>
              }
            />
          </div></div>
        </Sample>
        <Sample title="VersionCard · con notas" code="VersionCard · card variant" col grid>
          <VersionCard
            status="live"
            statusIcon={<Icon name="check" size={16} />}
            version="1.21.1"
            badges={
              <div className="flex gap-1">
                <Badge tone="ok">Publicada</Badge>
              </div>
            }
            meta="Fabric 0.16 · 40 archivos"
            notes="Cambios: mejor rendimiento, soporte para Sodium, correcciones de bugs."
            date="14 Jun 2026"
          />
          <VersionCard
            status="draft"
            statusIcon={<Icon name="layers" size={16} />}
            version="1.21.2"
            badges={<Badge tone="accent">Borrador</Badge>}
            meta="Fabric 0.17"
            notes="WIP: testeando nuevos mods de calidad de vida."
            date="18 Jun 2026"
          />
        </Sample>
      </Section>

      <Section
        id="featuretoggle"
        kicker="Admin"
        title="Interruptor de función"
        lead={<><code>&lt;FeatureToggle&gt;</code> activa/desactiva configuraciones — el cuerpo (children) se revela solo cuando está activado. Interactivo con estado local.</>}
        statesSize="md"
        states={[
          { state: "interactive", children: <FeatureToggle icon={<Icon name="shield" size={20} />} title="Whitelist de acceso" aria-label="Whitelist de acceso" description="Limita quién puede acceder a este paquete" checked={false} onChange={() => {}} /> },
          { state: "checked", children: <FeatureToggle icon={<Icon name="shield" size={20} />} title="Whitelist de acceso" aria-label="Whitelist de acceso" description="Limita quién puede acceder a este paquete" checked={true} onChange={() => {}} /> },
        ]}
      >
        <Sample title="Toggle con control de estado" code="FeatureToggle · controlled" col>
          <FeatureToggleSample />
        </Sample>
      </Section>

      <Section
        id="selectcard"
        kicker="Admin"
        title="Tarjeta seleccionable"
        lead={<><code>&lt;SelectCard&gt;</code> es una tarjeta seleccionable — check visual + título + descripción. Grupo de tres para selección múltiple o alternativa.</>}
        states={[
          { state: "interactive", children: <SelectCard selected={false} onChange={() => {}} icon={<Icon name="cube" size={20} />} title="Fabric Loader" description="Modding framework ligero y rápido" /> },
          { state: "selected", children: <SelectCard selected={true} onChange={() => {}} icon={<Icon name="cube" size={20} />} title="Fabric Loader" description="Modding framework ligero y rápido" /> },
        ]}
        statesSize="md"
      >
        <Sample title="Selección de opciones" code="SelectCard · selection group" col grid>
          <SelectCardGroup />
        </Sample>
      </Section>
    </>
  )
}

const DEMO_EVENTS = [
  { id: "1", title: "Randomlocke de invierno", sub: "Pokémon Esmeralda", status: "active", label: "Activo" },
  { id: "2", title: "Copa Esmeralda", sub: "Torneo · 32 plazas", status: "upcoming", label: "Próximo" },
  { id: "3", title: "Reto de otoño", sub: "Pokémon Rojo Fuego", status: "completed", label: "Completado" },
]

function DemoEventTable({ query }: { query: string }) {
  const rows = DEMO_EVENTS.filter((e) => e.title.toLowerCase().includes(query.trim().toLowerCase()))
  return (
    <Table
      dense
      foldBelow="lg"
      rowKey={(row) => String(row.id)}
      columns={[
        { key: "event", label: "Evento", width: "50%", className: "max-w-0", fold: "title" },
        { key: "status", label: "Estado", className: "whitespace-nowrap", fold: "status" },
        { key: "actions", label: "Acciones", srOnly: true, align: "right", fold: "value" },
      ]}
      rows={rows.map((e) => ({
        id: e.id,
        event: <AvCell icon="calendar" title={e.title} sub={e.sub} />,
        status: <StatusTag {...EVENT_TAG[e.status]}>{e.label}</StatusTag>,
        actions: (
          <AvRowActions>
            <AvAction name="edit" aria-label="Editar" />
            <AvMoreMenu items={[{ label: "Eliminar", icon: "trash", danger: true, onSelect: () => {} }]} />
          </AvRowActions>
        ),
      }))}
    />
  )
}

function FeatureToggleSample() {
  const [on, setOn] = React.useState(false)
  return (
    <FeatureToggle
      icon={<Icon name="shield" size={20} />}
      title="Whitelist de acceso"
      aria-label="Whitelist de acceso"
      description="Limita quién puede acceder a este paquete"
      checked={on}
      onChange={setOn}
    >
      <Field className="mt-4">
        <label className="block text-13 font-medium text-txt-muted mb-2">Usuarios autorizados</label>
        <DropZone label="Subir lista de UUIDs" description=".txt" loadedLabel="Archivo cargado" onPick={() => {}} className="mb-3" />
        <Input placeholder="O pega aquí una lista de UUIDs..." />
      </Field>
    </FeatureToggle>
  )
}

function SelectCardGroup() {
  const [selected, setSelected] = React.useState("fabric")
  return (
    <div className="grid gap-3 w-full">
      <SelectCard
        selected={selected === "fabric"}
        onChange={() => setSelected("fabric")}
        icon={<Icon name="cube" size={20} />}
        title="Fabric Loader"
        description="Modding framework ligero y rápido"
      />
      <SelectCard
        selected={selected === "forge"}
        onChange={() => setSelected("forge")}
        icon={<Icon name="layers" size={20} />}
        title="Forge"
        description="Ecosistema maduro de mods para Minecraft"
      />
      <SelectCard
        selected={selected === "neoforge"}
        onChange={() => setSelected("neoforge")}
        icon={<Icon name="layers" size={20} />}
        title="NeoForge"
        description="Continuación mantenida de Forge"
      />
    </div>
  )
}
