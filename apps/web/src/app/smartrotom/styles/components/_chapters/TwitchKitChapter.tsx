"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import {
  Avatar,
  BlockSkeleton,
  Button,
  CAPS,
  Caps,
  CategoryTile,
  Chip,
  I,
  IconButton,
  Label,
  LiveTag,
  Panel,
  ReadoutGrid,
  RowsSkeleton,
  SearchField,
  StatePanel,
  StatusTag,
  TextButton,
  TextLink,
  TilesSkeleton,
  ViewerBar,
} from "@/app/smartrotom/mewtwitch/_components/ui"
import { MONO_LABEL, Sample, Section, Swatches } from "../showcase-shared"
import {
  TWITCH_BUTTON_STATES,
  TWITCH_CHAT,
  TWITCH_ROWS,
  TWITCH_STATE_TOKENS,
  TWITCH_TOKENS,
  TWITCH_TYPE_ROWS,
  type ForcedState,
} from "./media-demo"

const KICKER = "MewTwitch"
const MAX_VIEWERS = Math.max(...TWITCH_ROWS.map((r) => r.viewers))

function StateRow({
  label,
  states,
  variant,
  size,
  children,
}: {
  label: string
  states: ForcedState[]
  variant: "primary" | "outline" | "ghost"
  size?: "sm" | "md"
  children: string
}) {
  return (
    <div className="grid w-full gap-2">
      <b className="font-mtw text-mtw-label text-mtw-ink-2">{label}</b>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(138px,100%),1fr))] items-end gap-x-3 gap-y-4">
        {states.map((s) => (
          <div key={s.key} className="flex min-w-0 flex-col items-start gap-2">
            <span className="font-mtw text-mtw-meta text-mtw-ink-3">{s.label}</span>
            <Button variant={variant} size={size} disabled={s.disabled} className={s.force}>
              {children}
            </Button>
          </div>
        ))}
      </div>
    </div>
  )
}

function Rule({ children }: { children: React.ReactNode }) {
  return <li className="border-l-2 border-mtw-pick pl-3 font-mtw text-mtw-body text-mtw-ink-2">{children}</li>
}

export function TwitchKitChapter() {
  const [filter, setFilter] = React.useState(true)
  const [sort, setSort] = React.useState<"viewers" | "recent">("viewers")
  return (
    <>
      <Section
        id="mtw-tokens"
        kicker={KICKER}
        title="Tokens"
        lead={
          <>
            Literales, sin variables CSS: <code>mtw-*</code> cuelga de la raíz <code>.mtw-app</code>. El morado solo marca
            selección; el directo es rojo y siempre lleva la palabra.
          </>
        }
      >
        <Sample app="mtw" title="Paleta" code="colors.mtw" canvas={false} col>
          <Swatches tokens={TWITCH_TOKENS} />
        </Sample>
        <Sample
          app="mtw"
          title="Estados de botón"
          code="D-28"
          canvas={false}
          col
          note="Cada estado tiene su valor calculado: hover y pulsado no se pintan con filtros."
        >
          <Swatches tokens={TWITCH_STATE_TOKENS} />
        </Sample>
        <Sample app="mtw" title="Escala tipográfica" code="font-mtw · font-mtw-display · font-mtw-mono" col>
          <div className="grid w-full gap-4">
            {TWITCH_TYPE_ROWS.map((r) => (
              <div key={r.meta} className="grid items-baseline gap-1 sm:grid-cols-[15rem_1fr] sm:gap-5">
                <span className={cn(MONO_LABEL, "normal-case tracking-normal text-mtw-ink-3")}>{r.meta}</span>
                <span className={cn(r.cls, "text-mtw-ink")}>{r.text}</span>
              </div>
            ))}
          </div>
        </Sample>
      </Section>

      <Section
        id="mtw-botones"
        kicker={KICKER}
        title="Botones"
        lead="Cinco estados por variante: reposo, hover, foco visible, pulsado y desactivado. Solo cambia el color."
      >
        <Sample app="mtw" title="Principal" code="Button variant=primary" col>
          <StateRow label="Principal · 40" variant="primary" states={TWITCH_BUTTON_STATES.primary}>
            Entrar al directo
          </StateRow>
          <StateRow label="Principal · 36" variant="primary" size="sm" states={TWITCH_BUTTON_STATES.primary}>
            Entrar al directo
          </StateRow>
        </Sample>
        <Sample app="mtw" title="Contorno" code="Button variant=outline" col>
          <StateRow label="Contorno · 40" variant="outline" states={TWITCH_BUTTON_STATES.outline}>
            Ver el canal
          </StateRow>
        </Sample>
        <Sample app="mtw" title="Fantasma" code="Button variant=ghost" col>
          <StateRow label="Fantasma · 40" variant="ghost" states={TWITCH_BUTTON_STATES.ghost}>
            Avisarme
          </StateRow>
        </Sample>
        <Sample app="mtw" title="Enlace, icono y chips" code="TextLink · IconButton · Chip">
          <TextLink href="#">Ver todo</TextLink>
          <TextButton onClick={() => {}}>Reintentar ahora</TextButton>
          <IconButton label="Volumen">
            <I.volume size={20} />
          </IconButton>
          <IconButton label="Calidad" wide>
            AUTO
          </IconButton>
          <Chip pressed={filter} onClick={() => setFilter((v) => !v)}>
            Pokémon Showdown
          </Chip>
          <Chip pressed={false}>Minecraft</Chip>
          <div className="flex">
            <Chip look="segmented" edge="first" pressed={sort === "viewers"} onClick={() => setSort("viewers")}>
              Espectadores
            </Chip>
            <Chip look="segmented" edge="last" pressed={sort === "recent"} onClick={() => setSort("recent")}>
              Recientes
            </Chip>
          </div>
        </Sample>
      </Section>

      <Section
        id="mtw-campos"
        kicker={KICKER}
        title="Campos"
        lead={
          <>
            El campo dibuja el anillo en su caja con <code>focus-within</code>; el borde pasa a <code>mtw-pick</code>{" "}
            mientras guarda una consulta.
          </>
        }
      >
        <Sample app="mtw" title="Búsqueda" code="SearchField" col>
          <div className="grid w-full gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <span className="font-mtw text-mtw-meta text-mtw-ink-3">Reposo</span>
              <SearchField label="Buscar directos" value="" onChange={() => {}} placeholder="Buscar canales y directos" />
            </div>
            <div className="grid gap-2">
              <span className="font-mtw text-mtw-meta text-mtw-ink-3">Foco dentro</span>
              <SearchField
                label="Buscar con foco"
                value=""
                onChange={() => {}}
                placeholder="Buscar canales y directos"
                className="shadow-mtw-focus"
              />
            </div>
            <div className="grid gap-2">
              <span className="font-mtw text-mtw-meta text-mtw-ink-3">Con texto</span>
              <SearchField
                label="Buscar con texto"
                value="torneo de enero"
                onChange={() => {}}
                onClear={() => {}}
                clearLabel="Borrar la búsqueda"
              />
            </div>
            <div className="grid gap-2">
              <span className="font-mtw text-mtw-meta text-mtw-ink-3">Desactivado</span>
              <SearchField label="Buscar desactivado" value="" onChange={() => {}} placeholder="Buscar canales y directos" disabled />
            </div>
          </div>
        </Sample>
      </Section>

      <Section
        id="mtw-identidad"
        kicker={KICKER}
        title="Avatares y etiquetas"
        lead="Cabeza cuadrada es un jugador de Boffmedia; redonda es un canal externo. La marca de directo siempre va con un número o una palabra en la misma fila."
      >
        <Sample app="mtw" title="Jugador y externo" code="Avatar kind size live" col>
          <div className="flex flex-wrap items-end gap-5">
            {([28, 40, 56] as const).map((s) => (
              <div key={s} className="flex flex-col items-center gap-2">
                <Avatar kind="player" size={s} name="LaPokeTaberna" />
                <span className="font-mtw text-mtw-meta text-mtw-ink-3">jugador · {s}</span>
              </div>
            ))}
            {([28, 40, 56] as const).map((s) => (
              <div key={s} className="flex flex-col items-center gap-2">
                <Avatar kind="external" size={s} name="Liga Sprite" />
                <span className="font-mtw text-mtw-meta text-mtw-ink-3">externo · {s}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Avatar kind="player" size={40} name="LaPokeTaberna" live decorative />
            <span className="font-mtw text-mtw-body text-mtw-ink">LaPokeTaberna</span>
            <span className="font-mtw-mono text-mtw-num text-mtw-ink-2">312 viendo</span>
          </div>
        </Sample>
        <Sample app="mtw" title="Etiquetas" code="LiveTag · StatusTag · Caps · Label">
          <LiveTag>EN VIVO</LiveTag>
          <StatusTag>DESCONECTADO</StatusTag>
          <StatusTag tone="pending">FIN DE LA EMISIÓN</StatusTag>
          <Caps tone="ok">Conectado</Caps>
          <Caps tone="live">ERROR 503 · helix/streams</Caps>
          <Label as="span">Acerca del canal</Label>
        </Sample>
      </Section>

      <Section
        id="mtw-tarjetas"
        kicker={KICKER}
        title="Filas, lecturas y chat"
        lead="Las mayúsculas espaciadas solo viven en cabeceras de tabla, etiquetas de lectura y códigos de estado."
      >
        <Sample app="mtw" title="Directorio" code="tabla real · ViewerBar" col>
          <div className="w-full overflow-x-auto border border-mtw-line bg-mtw-surface">
            <table aria-label="Directorio de ejemplo" className="w-full min-w-[640px] table-fixed border-collapse">
              <thead>
                <tr className="border-b border-mtw-line">
                  <th scope="col" className={cn(CAPS, "h-9 w-10 pl-4 text-left text-mtw-ink-3")}>#</th>
                  <th scope="col" className={cn(CAPS, "h-9 w-[18%] px-2 text-left text-mtw-ink-3")}>Canal</th>
                  <th scope="col" className={cn(CAPS, "h-9 px-2 text-left text-mtw-ink-3")}>Título</th>
                  <th scope="col" className={cn(CAPS, "h-9 w-[120px] px-2 text-right text-mtw-ink-3")}>Espectadores</th>
                  <th scope="col" className={cn(CAPS, "h-9 w-[92px] pl-2 pr-4 text-right text-mtw-ink-3")}>Tiempo</th>
                </tr>
              </thead>
              <tbody>
                {TWITCH_ROWS.map((r) => (
                  <tr key={r.rank} className="h-mtw-row border-b border-mtw-line-row last:border-b-0">
                    <td className="pl-4 font-mtw-mono text-mtw-num text-mtw-ink-3">{r.rank}</td>
                    <td className="truncate px-2 font-mtw text-mtw-body font-semibold text-mtw-ink">{r.channel}</td>
                    <td className="truncate px-2 font-mtw text-mtw-body text-mtw-ink-2">{r.title}</td>
                    <td className="px-2">
                      <ViewerBar value={r.viewers} max={MAX_VIEWERS} display={String(r.viewers)} />
                    </td>
                    <td className="pl-2 pr-4 text-right font-mtw-mono text-mtw-meta text-mtw-ink-2">{r.uptime}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Sample>
        <Sample app="mtw" title="Casillas de lectura" code="ReadoutGrid" col>
          <ReadoutGrid
            items={[
              { label: "Espectadores", value: "312", kind: "number" },
              { label: "En directo desde", value: "18:20", kind: "number" },
              { label: "Idioma", value: "Español", kind: "text" },
              { label: "Seguidores", value: "8,4 k", kind: "number" },
            ]}
          />
        </Sample>
        <Sample app="mtw" title="Categoría" code="CategoryTile">
          <div className="w-28">
            <CategoryTile game={{ id: "demo", name: "Pokémon Showdown", box_art_url: "" }} />
          </div>
          <div className="w-28">
            <CategoryTile game={{ id: "demo2", name: "Minecraft", box_art_url: "" }} />
          </div>
        </Sample>
        <Sample app="mtw" title="Líneas de chat" code="mtw-chat · Caps" col>
          <Panel className="grid w-full gap-2 p-4">
            {TWITCH_CHAT.map((m) => (
              <p key={m.who} className="m-0 font-mtw text-mtw-meta text-mtw-chat">
                {m.badge && (
                  <span
                    className={cn(
                      "mr-1.5 px-1 py-px font-mtw-mono text-mtw-status",
                      m.badge === "MOD" ? "bg-mtw-mod text-mtw-mod-ink" : "bg-mtw-select text-mtw-ink-2",
                    )}
                  >
                    {m.badge}
                  </span>
                )}
                <b className="font-semibold text-mtw-ink">{m.who}</b>: {m.text}
              </p>
            ))}
          </Panel>
        </Sample>
      </Section>

      <Section
        id="mtw-reproductor"
        kicker={KICKER}
        title="Reproductor"
        lead="La tira de controles del directo, sin incrustar: borde superior rojo, botones de 40 px y el tiempo en mono."
      >
        <Sample app="mtw" title="Controles del directo" code="IconButton · LiveTag" col>
          <div className="flex min-h-12 w-full flex-wrap items-center gap-1 border border-mtw-line-2 border-t-[3px] border-t-mtw-live bg-mtw-bg px-2">
            <IconButton label="Pausa">
              <I.pause size={20} />
            </IconButton>
            <IconButton label="Volumen">
              <I.volume size={20} />
            </IconButton>
            <LiveTag>EN VIVO</LiveTag>
            <span className="px-2 font-mtw-mono text-mtw-meta text-mtw-ink-2">En directo · 2:14:08</span>
            <span className="ml-auto" />
            <IconButton label="Calidad" wide>
              AUTO
            </IconButton>
            <IconButton label="Pantalla completa">
              <I.fullscreen size={20} />
            </IconButton>
          </div>
        </Sample>
      </Section>

      <Section
        id="mtw-estados"
        kicker={KICKER}
        title="Estados"
        lead="El borde superior de 3 px dice el estado de un vistazo: gris espera, ámbar reconecta o no hay conexión, rojo falla."
      >
        <Sample app="mtw" title="Cargando" code="RowsSkeleton · TilesSkeleton · BlockSkeleton" col>
          <RowsSkeleton label="Cargando el directorio" caption="Pidiendo 24 directos a Twitch…" count={3} />
          <TilesSkeleton label="Cargando categorías" count={5} />
          <BlockSkeleton label="Cargando el canal" />
        </Sample>
        <Sample app="mtw" title="Vacío" code="StatePanel kind=empty" col>
          <StatePanel
            kind="empty"
            title="Nadie de Boffmedia está en el aire"
            body="El próximo directo programado: HOY 21:00 · Torneos de Boffmedia · mesa 2"
            actions={<Button variant="outline">Avisarme</Button>}
          />
        </Sample>
        <Sample app="mtw" title="Error con código" code="StatePanel kind=error" col>
          <StatePanel
            kind="error"
            code="ERROR 503 · helix/streams"
            title="Twitch no responde"
            body="No es que no haya directos: no pudimos preguntar."
            actions={<Button variant="outline">Reintentar ahora</Button>}
          />
        </Sample>
        <Sample app="mtw" title="Sin conexión y fin de emisión" code="kind=offline · ended" col>
          <div className="grid w-full gap-4 sm:grid-cols-2">
            <StatePanel
              kind="offline"
              title="Reconectando al chat"
              body="Intento 2. Seguimos probando."
              actions={<Button variant="outline">Reintentar</Button>}
            />
            <StatePanel
              kind="ended"
              tag={<StatusTag tone="pending">FIN DE LA EMISIÓN</StatusTag>}
              title="Canal Píxel no está en directo"
              body="Su último directo fue hace 3 días."
              actions={<Button variant="outline">Ver el canal</Button>}
            />
          </div>
        </Sample>
      </Section>

      <Section id="mtw-reglas" kicker={KICKER} title="Reglas">
        <Sample app="mtw" title="Reglas del kit" code="Twitch-Kit" col>
          <ul className="m-0 grid w-full list-none gap-3 p-0">
            <Rule>El morado solo marca selección; el directo es rojo y siempre lleva la palabra.</Rule>
            <Rule>Mayúsculas espaciadas solo en cabeceras de tabla, etiquetas de lectura y códigos de estado.</Rule>
            <Rule>Cabeza cuadrada es un jugador de Boffmedia; redonda es un canal externo.</Rule>
            <Rule>Los paneles no se redondean: el borde superior dice el estado.</Rule>
            <Rule>Un punto o un color nunca dicen un estado solos: van con una palabra o un número.</Rule>
          </ul>
        </Sample>
      </Section>
    </>
  )
}
