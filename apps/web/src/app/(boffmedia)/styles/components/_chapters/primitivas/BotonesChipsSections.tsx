"use client"

import * as React from "react"
import { Sample, Section } from "../../showcase-shared"
import { Avatar, AvatarGroup, Badge, Button, CARD_HIT, CheckMark, Chip, ChipGroup, IconBox, IconButton, LeadBar, RadioMark, ToolBar, toast } from "@boffmedia/ui"
import { StatusChip } from "@/components/boffmedia/ui/events"

/** Tarjeta de muestra con el recipe CARD_HIT: el botón overlay va primero y la acción anidada queda por encima. */
function HitCard({ title, selected }: { title: string; selected?: boolean }) {
  const id = React.useId()
  return (
    <div className="relative isolate w-full max-w-[17.5rem] border border-solid border-line bg-panel p-4 cut-corner cut-corner-edge corner-12">
      <button type="button" className={CARD_HIT} aria-labelledby={id} aria-pressed={selected === undefined ? undefined : selected} onClick={() => {}} />
      {selected && <LeadBar />}
      {selected && <CheckMark className="absolute right-3 top-3 z-local-2" />}
      <b id={id} className="block font-display text-15 not-italic uppercase tracking-text">
        {title}
      </b>
      <span className="mt-1 block text-13 text-txt-muted">Toda la tarjeta es un solo botón.</span>
      <Button size="sm" variant="ghost" className="relative z-local-2 mt-3">
        Acción anidada
      </Button>
    </div>
  )
}

export function BotonesChipsSections() {
  const [busy, setBusy] = React.useState(false)
  const [busy2, setBusy2] = React.useState(false)
  const [fchips, setFchips] = React.useState(["VGC", "Singles", "Clima", "Compartir"])
  const [chipG, setChipG] = React.useState("todos")
  const [chipM, setChipM] = React.useState<string[]>(["vgc", "clima"])
  return (
    <>
      <Section
        id="botones"
        kicker="Primitivas"
        title="Botones"
        states={[
          { state: "interactive", children: <Button>Guardar</Button> },
          { state: "disabled", children: <Button disabled>Guardar</Button> },
          { state: "loading", children: <Button loading>Guardar</Button> },
        ]}
      >
        <Sample title="Variantes" code="<Button variant size icon>">
          <Button variant="pri">Primario</Button>
          <Button>Secundario</Button>
          <Button variant="ghost">Fantasma</Button>
          <Button variant="danger">Peligro</Button>
          <Button variant="pri" disabled>
            Deshabilitado
          </Button>
        </Sample>
        <Sample
          title="Tamaños e iconos"
          code='size="sm" | "md" | "lg"'
          note={
            <>
              Una sola escala de controles: <code>sm</code> 32px, <code>md</code> 40px, <code>lg</code> 48px. <code>IconButton</code> usa el mismo
              chasis, así que un botón con texto y uno de solo icono se alinean en la misma barra.
            </>
          }
        >
          <Button variant="pri" size="lg" iconRight="arrow">
            Explorar juegos
          </Button>
          <IconButton name="settings" aria-label="Ajustes" size="lg" />
          <Button variant="pri" iconRight="arrow">
            Inscribirse
          </Button>
          <IconButton name="bell" aria-label="Notificaciones" />
          <Button size="sm" icon="download">
            Exportar
          </Button>
          <IconButton name="search" aria-label="Buscar" size="sm" />
        </Sample>
        <Sample
          title="Estado de carga"
          code="<Button loading>"
          note={
            <>
              Click → estado ocupado: el spinner sustituye la etiqueta sin cambiar el ancho, marca <code>aria-busy</code> y bloquea la interacción.
            </>
          }
        >
          <Button
            variant="pri"
            icon="download"
            loading={busy}
            onClick={() => {
              setBusy(true)
              setTimeout(() => {
                setBusy(false)
                toast({ tone: "ok", title: "Exportado", msg: "El equipo se guardó en tu perfil." })
              }, 1800)
            }}
          >
            {busy ? "Guardando…" : "Probar loading"}
          </Button>
          <Button icon="refresh" loading={busy2} onClick={() => { setBusy2(true); setTimeout(() => setBusy2(false), 1800) }}>
            {busy2 ? "Sincronizando…" : "Sincronizar"}
          </Button>
          <Button variant="pri" loading>
            Cargando
          </Button>
        </Sample>
        <Sample
          title="Voces"
          code='voice="loud" | "quiet"'
          col
          note={<>Voz alta y voz baja nunca en el mismo grupo: la voz baja vive en barras de herramienta, cabeceras de panel, banners y filas densas; la voz alta, en páginas, estados vacíos, accesos y llamadas principales.</>}
        >
          <div className="grid w-full gap-4">
            <ToolBar className="!my-0 !mb-0">
              <Button voice="quiet" size="sm" icon="plus">
                Añadir
              </Button>
              <Button voice="quiet" size="sm" icon="download">
                Exportar
              </Button>
              <Button voice="quiet" size="sm" variant="ghost" icon="refresh">
                Actualizar
              </Button>
            </ToolBar>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="pri" iconRight="arrow">
                Inscribirse
              </Button>
              <Button>Ver bases</Button>
            </div>
          </div>
        </Sample>
      </Section>

      <Section
        id="chips"
        kicker="Primitivas"
        title="Chips y badges"
        states={[
          { state: "interactive", children: <Chip onClick={() => {}}>Singles</Chip> },
          { state: "selected", children: <Chip selected onClick={() => {}}>Singles</Chip> },
        ]}
      >
        <Sample title="Chips" code="<Chip selected>" note={<>Chips filtran y etiquetan; con <code>selected</code> se encienden en naranja.</>}>
          <Chip>Sincronización en vivo</Chip>
          <Chip>Multiplataforma</Chip>
          <Chip selected>VGC</Chip>
          <Chip onClick={() => {}}>Minecraft</Chip>
        </Sample>
        <Sample
          title="Badges de estado"
          code="<Badge tone> · <StatusChip tone label>"
          note={<>Las palabras de ciclo de vida pasan por <code>StatusChip</code> y la tabla de estados de abajo; el tono suelto de <code>Badge</code> queda para etiquetas que no son un estado (Nuevo, Beta, un aviso).</>}
        >
          <Badge live>En vivo</Badge>
          <Badge tone="accent">Nuevo</Badge>
          <Badge tone="info">Beta</Badge>
          <Badge tone="warn">Requiere revisión</Badge>
          <StatusChip tone="soon" label="Próximo" />
          <StatusChip tone="open" label="Activo" />
          <StatusChip tone="finished" label="Cerrado" />
        </Sample>
        <Sample
          title="Tabla de estados"
          code="<StatusChip tone label>"
          note={<>live = ocurre ahora (un evento o torneo en marcha); playing = en marcha pero no es el titular (una partida, una ronda, un trabajo).</>}
        >
          <StatusChip tone="live" label="En directo" />
          <StatusChip tone="open" label="Abierto" />
          <StatusChip tone="playing" label="En juego" />
          <StatusChip tone="soon" label="Próximamente" />
          <StatusChip tone="finished" label="Finalizado" />
          <StatusChip tone="cancelled" label="Cancelado" />
        </Sample>
        <Sample
          title="Punto y pulso"
          code="<Badge dot pulse live>"
          note={<>pulse no es live: punto que late sin el relleno sólido. live es el relleno naranja con punto, solo para lo que pasa ahora.</>}
        >
          <Badge live>En vivo</Badge>
          <Badge tone="ok" dot>
            Activo
          </Badge>
          <Badge tone="warn" pulse>
            Comprobando
          </Badge>
          <Badge tone="info" pulse>
            Conectando
          </Badge>
        </Sample>
        <Sample title="Chips con tono" code="<Chip selected tone>" note={<>El tono tiñe la barra, la etiqueta y el marco del chip seleccionado; sin seleccionar, todos son iguales.</>}>
          <Chip selected tone="ok">
            Abierto
          </Chip>
          <Chip selected tone="warn">
            En juego
          </Chip>
          <Chip selected tone="bad">
            Cancelado
          </Chip>
          <Chip selected tone="info">
            Próximamente
          </Chip>
          <Chip tone="ok">Sin seleccionar</Chip>
        </Sample>
        <Sample title="Chips descartables" code="<Chip selected onRemove>" note={<>Para filtros activos: la ✕ quita el chip sin disparar el chip entero.</>}>
          {fchips.map((t) => (
            <Chip key={t} selected onRemove={() => setFchips((a) => a.filter((x) => x !== t))}>
              {t}
            </Chip>
          ))}
          {fchips.length === 0 && (
            <Button size="sm" variant="ghost" icon="refresh" onClick={() => setFchips(["VGC", "Singles", "Clima", "Compartir"])}>
              Restaurar filtros
            </Button>
          )}
        </Sample>
        <Sample title="Avatares" code="<Avatar size src hue ring> · <AvatarGroup items max>" note={<>Tres tamaños (24 / 36 / 64) y una imagen opcional que cae a las iniciales si falla. <code>hue</code> tiñe borde, fondo y letras con un matiz; <code>ring</code> marca el avatar propio o del podio con el contorno de acento. <code>sm</code> entra en una fila de tabla de 32 px o en una línea de selector.</>}>
          <Avatar size="sm">AX</Avatar>
          <Avatar>AX</Avatar>
          <Avatar accent>NV</Avatar>
          <Avatar size="lg">KR</Avatar>
          <Avatar hue={210}>JR</Avatar>
          <Avatar hue={150}>MG</Avatar>
          <Avatar ring>TÚ</Avatar>
          <Avatar src="data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 36 36'><rect width='36' height='36' fill='%23ff5c0a'/><circle cx='18' cy='14' r='6' fill='%23120a04'/><path d='M6 34c2-8 22-8 24 0z' fill='%23120a04'/></svg>" alt="">AX</Avatar>
          <Avatar size="sm" src="data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 36 36'><rect width='36' height='36' fill='%23ff5c0a'/><circle cx='18' cy='14' r='6' fill='%23120a04'/><path d='M6 34c2-8 22-8 24 0z' fill='%23120a04'/></svg>" alt="">AX</Avatar>
          <AvatarGroup items={["AX", { label: "NV", accent: true }, "KR", "JR", "MG", "CL", "ZZ"]} max={5} />
        </Sample>
        <Sample title="Caja de icono" code="<IconBox icon tone size>" note={<>El patrón «icono en caja tintada»; los tonos semánticos siguen reservados a estado.</>}>
          <IconBox icon="sword" size="lg" />
          <IconBox icon="cards" tone="info" />
          <IconBox icon="check" tone="ok" />
          <IconBox icon="alert" tone="warn" size="sm" />
          <IconBox icon="tree" tone="neutral" />
        </Sample>
        <Sample
          title="Grupo de chips"
          code="<ChipGroup label value onChange options multi>"
          col
          note={<>Filtro compacto en mono: exclusivo o <code>multi</code>. Cada opción admite <code>count</code> y un punto de <code>color</code>.</>}
        >
          <div className="grid gap-4 w-full max-w-[27.5rem]">
            <ChipGroup
              label="Formato"
              value={chipG}
              onChange={(v) => setChipG(v as string)}
              options={[
                { value: "todos", label: "Todos", count: 224 },
                { value: "vgc", label: "VGC", count: 128 },
                { value: "singles", label: "Singles", count: 64 },
                { value: "draft", label: "Draft", count: 32 },
              ]}
            />
            <ChipGroup
              label="Etiquetas (multi)"
              multi
              value={chipM}
              onChange={(v) => setChipM(v as string[])}
              options={[
                { value: "vgc", label: "VGC", color: "hsl(18 90% 55%)" },
                { value: "clima", label: "Clima", color: "hsl(200 80% 55%)" },
                { value: "tr", label: "Trick Room", color: "hsl(265 60% 66%)" },
                { value: "hyper", label: "Hyper Offense", color: "hsl(0 75% 60%)" },
              ]}
            />
          </div>
        </Sample>
      </Section>

      <Section
        id="marcas"
        kicker="Primitivas"
        title="Marcas de selección"
        lead={<>Las marcas que acompañan a un control seleccionado: la barra de 4px (<code>LeadBar</code>), el check naranja (<code>CheckMark</code>) y el rombo (<code>RadioMark</code>). Los chips, las tarjetas de opción y las alertas ya las llevan; esta sección las enseña sueltas.</>}
        statesSize="md"
        states={[
          { state: "interactive", children: <HitCard title="Tarjeta" selected={false} /> },
          { state: "selected", children: <HitCard title="Tarjeta" selected /> },
        ]}
      >
        <Sample title="Barra de selección" code="<LeadBar tone>" note={<>El host debe ser <code>relative</code>. El mismo trazo marca selección y alertas; el tono sigue el vocabulario de estado.</>}>
          {(["accent", "ok", "warn", "bad", "info", "neutral"] as const).map((tone) => (
            <div key={tone} className="relative border border-solid border-line bg-panel-2 py-3 pl-5 pr-4 text-14 text-txt">
              <LeadBar tone={tone} />
              {tone}
            </div>
          ))}
        </Sample>
        <Sample title="Check y rombo" code="<CheckMark> · <RadioMark checked>" note={<>CheckMark cierra una tarjeta o chip seleccionado; RadioMark es hueco apagado y relleno encendido.</>}>
          <CheckMark />
          <span className="inline-flex items-center gap-2 text-14 text-txt-muted">
            <RadioMark checked={false} /> Apagado
          </span>
          <span className="inline-flex items-center gap-2 text-14 text-txt">
            <RadioMark checked /> Marcado
          </span>
        </Sample>
        <Sample
          title="Tarjeta con botón overlay"
          code="CARD_HIT"
          note={<>Una tarjeta que navega es un contenedor <code>relative isolate</code> cuyo primer hijo es un botón <code>CARD_HIT</code>; la acción anidada lleva <code>relative z-local-2</code> para quedar por encima.</>}
        >
          <HitCard title="Pack Pixelmon" />
        </Sample>
      </Section>
    </>
  )
}
