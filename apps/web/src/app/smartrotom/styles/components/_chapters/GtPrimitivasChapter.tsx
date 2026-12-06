"use client"

import * as React from "react"
import { JobGap, Sample, Section } from "../showcase-shared"
import { chapterHref } from "../showcase-data"
import {
  Avatar,
  Badge,
  Bar,
  Button,
  Card,
  Empty,
  Field,
  Icon,
  Modal,
  PageHead,
  Panel,
  Segmented,
  Seal,
  Select,
  Skeleton,
  Stamp,
  Stat,
  Sunken,
  TBody,
  TD,
  TH,
  THead,
  TR,
  Table,
  Tabs,
  TextArea,
  ToastHost,
  toast,
} from "@/app/smartrotom/gobierno/_components/ui"

export function GtPrimitivasChapter() {
  const [text, setText] = React.useState("")
  const [motivo, setMotivo] = React.useState("")
  const [cat, setCat] = React.useState("griefing")
  const [modalOpen, setModalOpen] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [tab, setTab] = React.useState("todas")
  const [seg, setSeg] = React.useState("todas")
  const [view, setView] = React.useState("lista")

  return (
    <>
      <Section
        id="gt-botones"
        kicker="Primitivas"
        title="Botones"
        lead="Cinco variantes más el dorado propio del Gobierno, en tres alturas, con estado desactivado y de carga."
      >
        <Sample
          title="Variantes"
          code="Button · variant accent | gold | bad | neutral | soft | ghost"
          app="gt"
          job="variantes"
          note="Cinco variantes de botón más el dorado propio del Gobierno: el dorado se reserva para adjudicar y convocar."
        >
          <Button variant="accent">Emitir multa</Button>
          <Button variant="gold" icon="award">
            Adjudicar
          </Button>
          <Button variant="bad" icon="alert">
            Escalar a busca
          </Button>
          <Button variant="neutral" icon="filter">
            Filtrar
          </Button>
          <Button variant="soft">Revisar</Button>
          <Button variant="ghost">Cancelar</Button>
        </Sample>

        <Sample
          title="Tamaños"
          code="size sm 32 · md 40 · lg 48 · iconOnly"
          app="gt"
          job="tamanos"
          note="Las tres alturas son fijas, no dependen del relleno. El botón cuadrado (iconOnly) sigue la misma altura y lleva siempre aria-label."
        >
          <Button variant="accent" size="sm">Pequeño</Button>
          <Button variant="accent" size="md">Mediano</Button>
          <Button variant="accent" size="lg">Grande</Button>
          <Button variant="neutral" size="sm" iconOnly icon="printer" aria-label="Imprimir, pequeño" />
          <Button variant="neutral" size="md" iconOnly icon="printer" aria-label="Imprimir, mediano" />
          <Button variant="neutral" size="lg" iconOnly icon="printer" aria-label="Imprimir, grande" />
        </Sample>

        <Sample
          title="Estados"
          code="rest · disabled"
          app="gt"
          job="estados"
          note="Tab o cursor para ver foco y hover. Desactivado no reacciona ni al ratón ni al teclado."
        >
          <Button variant="accent">Emitir multa</Button>
          <Button variant="neutral" icon="filter">Filtrar</Button>
          <Button variant="accent" disabled>Sin permisos</Button>
          <Button variant="gold" disabled>Adjudicar</Button>
          <Button variant="neutral" disabled>Filtrar</Button>
        </Sample>

        <Sample
          title="Cargando"
          code="loading"
          app="gt"
          job="cargando"
          note="Mientras carga, la etiqueta conserva su sitio pero se oculta, así que el ancho no salta."
        >
          <Button variant="accent" loading>Guardando</Button>
          <Button variant="neutral" loading>Filtrando</Button>
          <Button variant="gold" loading>Adjudicando</Button>
        </Sample>

        <Sample
          title="Botón enlace"
          code="<Button href variant size />"
          app="gt"
          note="Con href el mismo botón se dibuja como un enlace: una sola parada de tabulación y ningún botón anidado dentro de un Link. Desactivado queda fuera del orden de tabulación."
        >
          <Button href={chapterHref("Gobierno/Primitivas", "gt-j-variantes")} variant="gold" icon="award">
            Convocar evento
          </Button>
          <Button href={chapterHref("Gobierno/Primitivas", "gt-j-variantes")} variant="neutral" size="sm">
            Ver registro
          </Button>
          <Button href={chapterHref("Gobierno/Primitivas", "gt-j-variantes")} variant="accent" disabled>
            Sin permisos
          </Button>
        </Sample>
      </Section>

      <Section
        id="gt-campos"
        kicker="Primitivas"
        title="Campos y selección"
        lead="Campos de papel oficial: fondo claro, filete definido y una etiqueta en mono versal encima. Pestañas y segmentados eligen entre opciones."
      >
        <Sample title="Campos" code="Field · TextArea · Select · SearchBar · size · invalid · disabled" app="gt" job="campos" col>
          <Field value={motivo} onChange={setMotivo} label="Motivo de la sanción" placeholder="Describe la infracción…" />
          <Select
            value={cat}
            onChange={setCat}
            label="Categoría"
            options={[
              { value: "griefing", label: "Griefing" },
              { value: "theft", label: "Robo" },
              { value: "dispute", label: "Disputa" },
              { value: "harassment", label: "Acoso" },
              { value: "other", label: "Otros" },
            ]}
          />
          <TextArea value={text} onChange={setText} label="Alegaciones" rows={3} placeholder="Expón los hechos…" />
          <Field value="" onChange={() => {}} icon="search" placeholder="Buscar ciudadano…" />
        </Sample>

        <Sample
          title="Pestañas y segmentados"
          code="Tabs (con paneles) · Segmented (filtros) · variant · count"
          app="gt"
          job="seleccion"
          col
          note={<>Tabs es una lista de pestañas de verdad: flechas, Inicio y Fin mueven el foco y la selección, y cada pestaña apunta a su panel con <code>tabIds</code>. Segmented son botones con <code>aria-pressed</code> (filtros) o <code>aria-current</code> (navegación) para filas sin paneles. Las variantes son accent, neutral, gold y las cinco tintas de departamento; el contador se lee sobre el chip activo y sobre el inactivo.</>}
        >
          <Tabs
            idBase="gt-demo"
            aria-label="Estado de las denuncias"
            value={tab}
            onChange={setTab}
            options={[
              { value: "todas", label: "Todas", count: 24 },
              { value: "pendientes", label: "Pendientes", count: 9 },
              { value: "resueltas", label: "Resueltas", count: 15 },
            ]}
          />
          <div role="tabpanel" id={`gt-demo-panel-${tab}`} aria-labelledby={`gt-demo-tab-${tab}`} className="font-gt text-[0.8125rem] text-gt-ink-600">
            Panel de «{tab}».
          </div>
          <Segmented
            aria-label="Filtro"
            value={seg}
            onChange={setSeg}
            variant="seguridad"
            options={[
              { value: "todas", label: "Todas", count: 24 },
              { value: "abiertas", label: "Abiertas", count: 9 },
              { value: "cerradas", label: "Cerradas" },
            ]}
          />
          <Segmented
            aria-label="Vista"
            mode="current"
            value={view}
            onChange={setView}
            variant="gold"
            options={[
              { value: "lista", label: "Lista" },
              { value: "mapa", label: "Mapa" },
              { value: "archivo", label: "Archivo", disabled: true },
            ]}
          />
          <div className="flex flex-wrap gap-3">
            {(["accent", "neutral", "urbanismo", "hacienda", "justicia", "poblacion"] as const).map((v) => (
              <Segmented key={v} aria-label={v} variant={v} value="a" onChange={() => {}} options={[{ value: "a", label: v, count: 3 }, { value: "b", label: "otra" }]} />
            ))}
          </div>
        </Sample>

        <Sample
          title="Alturas y estados del campo"
          code="size sm 32 · md 40 · lg 48 · invalid · disabled"
          app="gt"
          col
          note="El foco lo dibuja el contorno de la raíz de la app; el borde que cambia a acento al enfocar es un refuerzo. Un campo inválido marca aria-invalid y borde de peligro."
        >
          <Field value="" onChange={() => {}} size="sm" placeholder="Pequeño, 32" />
          <Field value="" onChange={() => {}} size="md" placeholder="Mediano, 40" />
          <Field value="" onChange={() => {}} size="lg" placeholder="Grande, 48" />
          <Field value="Importe no válido" onChange={() => {}} invalid label="Con error" />
          <Field value="Sin permisos" onChange={() => {}} disabled label="Desactivado" />
        </Sample>
      </Section>

      <Section
        id="gt-etiquetas"
        kicker="Primitivas"
        title="Etiquetas y paneles"
        lead="Un distintivo cívico que sirve para estado, gravedad, categoría y expediente; ficha, panel y cajón hundido para todo lo demás."
      >
        <Sample
          title="Distintivos"
          code="Badge · variant · solid · dot"
          app="gt"
          job="etiquetas"
          note={<>El significado nunca lo lleva sólo el color: un distintivo siempre trae su palabra. Los mapas de estado (<code>DENUNCIA_STATUS</code>, <code>MULTA_STATUS</code>, <code>SEVERITY</code>…) viven en <code>_utils/tones.ts</code> como clases literales — un nombre de clase construido en tiempo de ejecución no compila y desaparece en silencio.</>}
        >
          <Badge variant="warn" dot>
            Pendiente
          </Badge>
          <Badge variant="info" dot>
            En revisión
          </Badge>
          <Badge variant="ok" dot>
            Resuelta
          </Badge>
          <Badge variant="bad" icon="alert" solid>
            Crítica
          </Badge>
          <Badge variant="urbanismo">Urbanismo</Badge>
          <Badge variant="justicia">Justicia</Badge>
          <Badge variant="gold" icon="star">
            Oficial
          </Badge>
          <Badge variant="neutral">EXP-0042</Badge>
        </Sample>

        <Sample title="Ficha, panel y cajón" code="Card · Panel · Sunken · Bar" app="gt" job="paneles" col>
          <Card dep="seguridad" className="w-full">
            <Bar icon="fileText" dep="seguridad" right={<Badge variant="warn">3 pendientes</Badge>}>
              Denuncias recientes
            </Bar>
            <div className="p-4 text-[0.8125rem] text-gt-ink-600">
              Una ficha con franja de departamento. El color llega como <code>--gt-dep</code> en línea.
            </div>
          </Card>

          <Panel className="w-full p-4">
            <div className="font-gt-display text-[0.9375rem] text-gt-ink-900">Panel</div>
            <p className="mt-1 text-[0.78125rem] text-gt-ink-600">Papel de fondo: agrupa sin levantar.</p>
          </Panel>

          <Sunken className="w-full p-4">
            <div className="font-gt-display text-[0.9375rem] text-gt-ink-900">Cajón hundido</div>
            <p className="mt-1 text-[0.78125rem] text-gt-ink-600">Para lo que está guardado, no para lo que actúa.</p>
          </Sunken>
        </Sample>

        <Sample title="Cabecera de página" code="PageHead" app="gt" col padded>
          <PageHead
            kicker="Hacienda"
            dep="hacienda"
            title="Tesorería municipal"
            sub="Todo lo que se ve aquí sale del libro mayor real de StarBank. Nada es autodeclarado."
            right={<Button variant="neutral" icon="download">Exportar</Button>}
          />
        </Sample>
      </Section>

      <Section
        id="gt-dialogo"
        kicker="Primitivas"
        title="Diálogo y avisos"
        lead="La ventana modal se abre sólo desde un disparador; el aviso sale abajo a la derecha."
      >
        <Sample
          title="Ventana modal"
          code="Modal"
          app="gt"
          job="dialogo"
          note="Se abre sólo desde un disparador. Escape, el fondo y la X la cierran; el foco vuelve al botón que la abrió."
        >
          <Button variant="neutral" icon="fileText" onClick={() => setModalOpen(true)}>
            Abrir
          </Button>
          <Modal
            open={modalOpen}
            onClose={() => setModalOpen(false)}
            kicker="Hacienda"
            title="Emitir multa"
            footer={
              <>
                <Button variant="ghost" onClick={() => setModalOpen(false)}>
                  Cancelar
                </Button>
                <Button
                  variant="accent"
                  loading={saving}
                  onClick={() => {
                    setSaving(true)
                    window.setTimeout(() => {
                      setSaving(false)
                      setModalOpen(false)
                    }, 900)
                  }}
                >
                  Emitir
                </Button>
              </>
            }
          >
            <p className="text-[0.8125rem] text-gt-ink-700">
              La multa queda registrada en el libro mayor y el ciudadano recibe un aviso.
            </p>
          </Modal>
        </Sample>

        <Sample
          title="Avisos"
          code="toast(msg, kind) · ToastHost"
          app="gt"
          job="avisos"
          note="Un aviso con icono y tono, abajo a la derecha: correcto o de fallo. Se retira solo."
        >
          <Button variant="neutral" icon="check" onClick={() => toast.success("Multa emitida.")}>
            Aviso correcto
          </Button>
          <Button variant="soft" icon="alert" onClick={() => toast("No se pudo registrar.", "error")}>
            Aviso de fallo
          </Button>
          <ToastHost />
        </Sample>
      </Section>

      <Section
        id="gt-estados"
        kicker="Primitivas"
        title="Progreso, carga y vacío"
        lead="El estado vacío no es un caso límite en este sistema: el gobierno acaba de constituirse y casi todos sus registros están en blanco. Progreso no tiene."
      >
        <JobGap app="gt" job="progreso" />

        <Sample
          title="Vacío y carga"
          code="Empty · Skeleton"
          app="gt"
          job="vacio"
          col
          note="El esqueleto tiene la forma de la propia tabla, no la de una ruleta dentro de una caja."
        >
          <Empty
            icon="scroll"
            title="Sin denuncias registradas"
            sub="No consta ninguna denuncia en el registro municipal. Cuando un ciudadano presente la primera, aparecerá aquí."
          />
          <div className="flex w-full flex-col gap-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </Sample>
      </Section>

      <Section
        id="gt-datos"
        kicker="Gobierno de Teras"
        title="Datos"
        lead="La estadística y el registro: las dos formas en que un gobierno mira sus propios números."
      >
        <Sample
          title="Estadísticas"
          code="Stat · variant"
          app="gt"
          note={<>La cifra va grabada (Baskerville, <code>tabular-nums</code>) y la etiqueta va en mono. La franja repite el color del departamento del que sale el dato.</>}
        >
          <div className="grid w-full grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="Tesorería" value="248.600" sub="₽ en caja" variant="hacienda" icon="coins" trend={1} />
            <Stat label="Denuncias" value="3" sub="sin resolver" variant="seguridad" icon="fileText" />
            <Stat label="Buscados" value="4" sub="en activo" variant="bad" icon="alert" />
            <Stat label="Parcelas" value="27" sub="registradas" variant="urbanismo" icon="mapPin" trend={-1} />
          </div>
        </Sample>

        <Sample
          title="El registro"
          code="Table · TH · TR · TD"
          app="gt"
          note={<>Toda lista en un gobierno es una tabla, y toda tabla es ésta: cabeceras en mono versal sobre un filete fuerte, filas con filete capilar. El alto de fila sigue a <code>--gt-row-py</code>, que <code>data-density</code> intercambia.</>}
        >
          <Table>
            <THead>
              <TR>
                <TH>Expediente</TH>
                <TH>Ciudadano</TH>
                <TH>Motivo</TH>
                <TH className="text-right">Importe</TH>
                <TH>Estado</TH>
              </TR>
            </THead>
            <TBody>
              {[
                ["M-2210", "AzulRival", "Construcción sobre terreno ajeno", "4.500", "warn", "Pendiente"],
                ["M-2207", "KogaNinja", "Uso de TNT en zona residencial", "1.200", "ok", "Pagada"],
                ["M-2205", "JessieRocket", "Bloqueo de vía pública", "3.000", "neutral", "Anulada"],
              ].map(([code, user, reason, amount, tone, label]) => (
                <TR key={code}>
                  <TD className="font-gt-mono text-[0.6875rem] uppercase tracking-[.1em]">{code}</TD>
                  <TD>
                    <span className="flex items-center gap-2">
                      <Avatar user={user} size={24} />
                      <span className="font-semibold text-gt-ink-900">{user}</span>
                    </span>
                  </TD>
                  <TD>{reason}</TD>
                  <TD className="text-right font-gt-mono tabular-nums text-gt-ink-900">{amount} ₽</TD>
                  <TD>
                    <Badge variant={tone as "warn" | "ok" | "neutral"}>{label}</Badge>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Sample>
      </Section>

      <Section
        id="gt-identidad"
        kicker="Gobierno de Teras"
        title="Sello, avatares e iconos"
        lead="La identidad del gobierno: el veredicto estampado, el sello de Teras, la cabeza del ciudadano y los glifos."
      >
        <Sample
          title="El sello estampado"
          code="Stamp · variant"
          app="gt"
          note="El veredicto sobre un expediente cerrado. Entra rotado y a escala, como un tampón que cae sobre el papel."
        >
          <Stamp variant="bad">Anulada</Stamp>
          <Stamp variant="ok">Pagada</Stamp>
          <Stamp variant="neutral">Archivado</Stamp>
        </Sample>

        <Sample title="Sello" code="Seal · size · ring · tone" app="gt" note="La marca de Teras: un sello grabado con leyenda circular. Con movimiento reducido la leyenda se queda quieta.">
          <Seal size={72} />
          <Seal size={48} ring={false} />
          <Seal size={48} tone="green" />
        </Sample>

        <Sample
          title="Avatares"
          code="Avatar"
          app="gt"
          note="La cabeza de Minecraft del ciudadano, enmarcada como la foto de un documento de identidad. Si el servicio de renders no conoce el nombre, cae a la inicial grabada."
        >
          <Avatar user="AshKetchum10" size={56} />
          <Avatar user="AgenteJenny" size={40} />
          <Avatar user="ProfesorOak" size={32} round />
          <Avatar user="" size={40} />
        </Sample>

        <Sample title="Iconos" code="Icon · 63 glifos" app="gt">
          {(
            [
              "home",
              "map",
              "mapPin",
              "landmark",
              "layers",
              "gavel",
              "scale",
              "shield",
              "alert",
              "fileText",
              "folder",
              "coins",
              "users",
              "badge",
              "megaphone",
              "star",
              "award",
              "scroll",
              "lock",
              "signal",
            ] as const
          ).map((n) => (
            <span key={n} className="flex flex-col items-center gap-1 text-gt-ink-600" title={n}>
              <Icon name={n} size={20} />
              <span className="font-gt-mono text-[0.6875rem] uppercase tracking-[.04em] text-gt-ink-500">{n}</span>
            </span>
          ))}
        </Sample>
      </Section>
    </>
  )
}
