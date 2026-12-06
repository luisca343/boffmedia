"use client"

import * as React from "react"
import { Sample, Section } from "../showcase-shared"
import { chapterHref } from "../showcase-data"
import {
  AccountAvatar,
  Avatar,
  Button,
  Card,
  CardBody,
  CategoryChip,
  Chip,
  ContactAvatar,
  EntityAvatar,
  Ico,
  Input,
  Label,
  PageHeader,
  SectionHead,
  Seg,
  Select,
  Sheet,
  Skeleton,
  Stepper,
  toast,
  ToastHost,
  type SegOption,
} from "@/app/smartrotom/starbank/_components/ui"
import { CATEGORIES } from "@/app/smartrotom/starbank/_utils/categories"
import { SB_ACCOUNTS } from "./sb-demo"

const CATEGORY_LIST = [
  CATEGORIES.league,
  CATEGORIES.shop,
  CATEGORIES.heal,
  CATEGORIES.transfer,
  CATEGORIES.reward,
  CATEGORIES.fee,
  CATEGORIES.subscription,
  CATEGORIES.other,
]

const RANGE_OPTIONS: SegOption[] = [
  { id: "7d", label: "7 días" },
  { id: "30d", label: "30 días" },
  { id: "12m", label: "12 meses" },
]

const STEPS = ["Destinatario", "Importe", "Confirmar"]

export function SbPrimitivasChapter() {
  const [range, setRange] = React.useState("30d")
  const [step, setStep] = React.useState(1)
  const [sheet, setSheet] = React.useState(false)

  return (
    <>
      <Section
        id="sb-botones"
        kicker="Primitivas"
        title="Botones"
        lead={
          <>
            Cinco variantes (<code>accent</code>, <code>neutral</code>, <code>soft</code>, <code>ghost</code>,{" "}
            <code>bad</code>) y tres tamaños de alto fijo: 32, 40 y 48 píxeles, con <code>iconOnly</code> para
            el cuadrado. <code>accent</code> es la única que proyecta la sombra de marca — una acción
            principal por pantalla; <code>bad</code> se lee como destructiva sin pasar el ratón.{" "}
            <code>glass</code> y <code>solid</code> son extras de Starbank que sólo existen sobre el azul del
            héroe.
          </>
        }
      >
        <Sample app="sb" job="variantes" title="Variantes" code="<Button variant>">
          <Button variant="accent">Enviar dinero</Button>
          <Button variant="neutral">Descargar extracto</Button>
          <Button variant="ghost">Ver todo</Button>
          <Button variant="bad">Cancelar envío</Button>
          <Button variant="soft">Programar pago</Button>
        </Sample>

        <Sample
          app="sb"
          title="Sobre el héroe"
          code="variant glass · solid"
          padded={false}
          note={
            <>
              Estas dos variantes asumen fondo azul saturado: <code>glass</code> es cristal sobre el degradado
              y <code>solid</code> el blanco que devuelve el contraste. Fuera del héroe se vuelven ilegibles.
            </>
          }
        >
          <div className="flex w-full flex-wrap items-center gap-3 bg-sb-700 p-[1.625rem]">
            <Button variant="glass">
              <Ico name="qrcode" size={16} /> Escanear QR
            </Button>
            <Button variant="glass">
              <Ico name="eye" size={16} /> Ocultar saldo
            </Button>
            <Button variant="solid">
              <Ico name="send" size={16} /> Nueva transferencia
            </Button>
          </div>
        </Sample>

        <Sample app="sb" job="tamanos" title="Tamaños e icono" code="size sm · md · lg · iconOnly">
          <Button variant="accent" size="sm">
            Pequeño
          </Button>
          <Button variant="accent" size="md">
            Medio
          </Button>
          <Button variant="accent" size="lg">
            Grande
          </Button>
          <Button variant="neutral" iconOnly size="md" aria-label="Más opciones">
            <Ico name="more" size={16} />
          </Button>
          <Button variant="accent" size="md">
            <Ico name="plus" size={16} /> Con icono
          </Button>
        </Sample>

        <Sample
          app="sb"
          job="estados"
          title="Estados"
          code="rest · disabled"
          note="Tab o cursor para ver foco y hover. El botón de Starbank no tiene estado pulsado: la selección va en Seg."
        >
          <Button variant="accent">Enviar dinero</Button>
          <Button variant="neutral">Descargar extracto</Button>
          <Button variant="accent" disabled>
            Enviar dinero
          </Button>
          <Button variant="neutral" disabled>
            Deshabilitado
          </Button>
        </Sample>

        <Sample
          app="sb"
          job="cargando"
          title="Cargando"
          code="<Button loading>"
          note={
            <>
              <code>loading</code> conserva el ancho, esconde la etiqueta, marca <code>aria-busy</code> y
              bloquea el clic.
            </>
          }
        >
          <Button variant="accent" loading>
            Enviando
          </Button>
          <Button variant="neutral" loading>
            Descargando
          </Button>
          <Button variant="accent" size="sm" loading>
            Pequeño
          </Button>
        </Sample>
      </Section>

      <Section
        id="sb-campos"
        kicker="Primitivas"
        title="Campos y selección"
        lead={
          <>
            <code>Input</code> y <code>Select</code> comparten caja, borde y foco, y miden lo mismo que un
            botón del mismo tamaño (<code>sm</code> 32, <code>md</code> 40, <code>lg</code> 48 píxeles). La
            etiqueta va siempre encima, en versalitas, nunca dentro del campo. <code>Seg</code> elige entre
            pocas opciones sin recargar.
          </>
        }
      >
        <Sample app="sb" job="campos" title="Campos" code="<Label> · <Input> · <Select>" col>
          <div className="grid w-full gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="sb-demo-dest">Destinatario</Label>
              <Input id="sb-demo-dest" placeholder="Nombre o nº de cuenta" defaultValue="Teras" />
            </div>
            <div>
              <Label htmlFor="sb-demo-amount">Importe</Label>
              <Input id="sb-demo-amount" inputMode="numeric" defaultValue="3.200" className="tabular-nums" />
            </div>
            <div>
              <Label htmlFor="sb-demo-cat">Categoría</Label>
              <Select id="sb-demo-cat" defaultValue="shop">
                {CATEGORY_LIST.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="sb-demo-locked">Cuenta origen (bloqueada)</Label>
              <Input id="sb-demo-locked" defaultValue="Rotom_Dex · 128.400 ¥" disabled className="tabular-nums" />
            </div>
          </div>
        </Sample>

        <Sample
          app="sb"
          job="seleccion"
          title="Segmentos"
          code="<Seg options value onChange>"
          note={
            <>
              <code>Seg</code> es un grupo de botones con <code>aria-pressed</code>, no una lista de pestañas.
              El mismo componente filtra en Datos, en contexto.
            </>
          }
        >
          <Seg options={RANGE_OPTIONS} value={range} onChange={setRange} aria-label="Rango de fechas" />
          <Seg options={RANGE_OPTIONS} value="7d" onChange={() => {}} size="sm" disabled aria-label="Rango bloqueado" />
        </Sample>

        <Sample
          app="sb"
          title="Foco"
          code="sb-focus · shadow-sb-focus"
          note={
            <>
              Con el teclado, todo control muestra el contorno azul de 2px que dibuja la regla de la raíz de
              Starbank (<code>sb-focus</code>). Los campos le suman el borde <code>sb-400</code> y el halo de
              3px <code>shadow-sb-focus</code>; ningún componente oculta el contorno.
            </>
          }
        >
          <div className="w-full max-w-[20rem]">
            <Label htmlFor="sb-demo-focus">Pulsa aquí</Label>
            <Input id="sb-demo-focus" placeholder="Concepto del envío" />
            <div className="mt-3 flex items-center gap-2">
              <Button variant="neutral" size="sm">
                Un botón enfocable
              </Button>
              <Button variant="ghost" size="sm" href={chapterHref("Starbank/Primitivas", "sb-j-variantes")}>
                Un enlace
              </Button>
            </div>
          </div>
        </Sample>
      </Section>

      <Section
        id="sb-etiquetas"
        kicker="Primitivas"
        title="Etiquetas y paneles"
        lead={
          <>
            <code>Chip</code> y <code>CategoryChip</code> nombran el estado y la categoría del dinero. Todo el
            contenido vive en tarjetas de <code>18px</code> de radio: <code>SectionHead</code> pone la
            cabecera con su acción y <code>CardBody</code> el cuerpo; <code>noPad</code> lo desactiva cuando
            dentro va una lista a sangre.
          </>
        }
      >
        <Sample
          app="sb"
          job="etiquetas"
          title="Chips de estado"
          code="<Chip variant dot lg>"
          note={
            <>
              La variante <code>neutral</code> es informativa y <code>accent</code> es la marca; <code>ok</code>,{" "}
              <code>bad</code>, <code>warn</code> e <code>info</code> cuantifican el estado del dinero. <code>dot</code> añade el punto y <code>lg</code> el tamaño de cabecera.
            </>
          }
        >
          <Chip variant="neutral">Neutro</Chip>
          <Chip variant="accent">Marca</Chip>
          <Chip variant="ok" dot>
            Completada
          </Chip>
          <Chip variant="bad" dot>
            Rechazada
          </Chip>
          <Chip variant="warn" dot>
            Pendiente
          </Chip>
          <Chip variant="info" dot>
            Programada
          </Chip>
          <Chip variant="accent" lg>
            Grande
          </Chip>
        </Sample>

        <Sample
          app="sb"
          title="Chips de categoría"
          code="<CategoryChip category>"
          note={
            <>
              Se alimenta de <code>CATEGORIES</code>, así que el punto, el texto y el tinte al 10% salen
              siempre de la misma fuente: leyenda, tabla y detalle no pueden desincronizarse.
            </>
          }
        >
          {CATEGORY_LIST.map((c) => (
            <CategoryChip key={c.id} category={c} />
          ))}
        </Sample>

        <Sample app="sb" job="paneles" title="Composición" code="<Card><SectionHead/><CardBody/></Card>" col>
          <div className="grid w-full gap-4 sm:grid-cols-2">
            <Card>
              <SectionHead
                title="Movimientos"
                eyebrow="Últimos 30 días"
                action={
                  <Button variant="ghost" size="sm">
                    Ver todo <Ico name="arrR" size={14} />
                  </Button>
                }
              />
              <CardBody>
                <p className="m-0 text-[0.84375rem] text-sb-fg-2">
                  Cuerpo con el ritmo por defecto: <code className="font-mono text-[0.75rem]">gap-3.5</code> y
                  padding lateral de 20px.
                </p>
                <div className="flex items-center gap-2">
                  <Chip variant="ok" dot>
                    12 ingresos
                  </Chip>
                  <Chip variant="bad" dot>
                    31 gastos
                  </Chip>
                </div>
              </CardBody>
            </Card>

            <Card flat>
              <SectionHead title="Tarjeta plana" eyebrow="flat" />
              <CardBody>
                <p className="m-0 text-[0.84375rem] text-sb-fg-2">
                  <code className="font-mono text-[0.75rem]">flat</code> quita la sombra: para tarjetas anidadas
                  dentro de otra superficie, donde una segunda sombra ensuciaría.
                </p>
                <div className="rounded-sb-md border border-sb-border bg-sb-surface-2 p-3 text-[0.78125rem] text-sb-fg-muted">
                  Bloque interior sobre <code className="font-mono text-[0.71875rem]">sb-surface-2</code>.
                </div>
              </CardBody>
            </Card>
          </div>
        </Sample>

        <Sample
          app="sb"
          theme="dark"
          title="La misma tarjeta, en oscuro"
          code='data-theme="dark"'
          col
          note={
            <>
              Ni una clase cambia. La tarjeta, la sombra y los chips leen variables, así que el tema los
              repinta solos — incluida la elevación, que en oscuro es una sombra negra y no la veladura azul
              del modo claro.
            </>
          }
        >
          <div className="grid w-full gap-4 sm:grid-cols-2">
            <Card>
              <SectionHead
                title="Movimientos"
                eyebrow="Últimos 30 días"
                action={
                  <Button variant="ghost" size="sm">
                    Ver todo <Ico name="arrR" size={14} />
                  </Button>
                }
              />
              <CardBody>
                <p className="m-0 text-[0.84375rem] text-sb-fg-2">Superficie sobre lienzo, con la misma jerarquía.</p>
                <div className="flex items-center gap-2">
                  <Chip variant="ok" dot>
                    12 ingresos
                  </Chip>
                  <Chip variant="bad" dot>
                    31 gastos
                  </Chip>
                </div>
              </CardBody>
            </Card>

            <Card flat>
              <SectionHead title="Tarjeta plana" eyebrow="flat" />
              <CardBody>
                <div className="rounded-sb-md border border-sb-border bg-sb-surface-2 p-3 text-[0.78125rem] text-sb-fg-muted">
                  Bloque interior sobre <code className="font-mono text-[0.71875rem]">sb-surface-2</code>.
                </div>
              </CardBody>
            </Card>
          </div>
        </Sample>
      </Section>

      <Section
        id="sb-dialogo"
        kicker="Primitivas"
        title="Diálogo y avisos"
        lead={
          <>
            <code>Sheet</code> saca un detalle sin abandonar la lista y el toast confirma una acción y
            desaparece a los 2,6 s. Datos los enseña con un movimiento real.
          </>
        }
      >
        <Sample
          app="sb"
          job="dialogo"
          title="Sheet"
          code="<Sheet title onClose>"
          note={
            <>
              Diálogo modal que entra por la derecha: el foco queda dentro, vuelve al botón al cerrar con{" "}
              <code>Esc</code> o la equis, y se nombra con su título. En Datos se abre con un movimiento real.
            </>
          }
        >
          <Button variant="neutral" onClick={() => setSheet(true)}>
            <Ico name="receipt" size={16} /> Abrir hoja
          </Button>
          {sheet && (
            <Sheet title="Detalle del envío" eyebrow="Transferencia" width={420} onClose={() => setSheet(false)}>
              <p className="m-0 text-[0.84375rem] text-sb-fg-2">
                Contenido de la hoja: se desplaza por dentro y la cabecera queda fija.
              </p>
              <Button variant="accent" onClick={() => setSheet(false)}>
                Cerrar
              </Button>
            </Sheet>
          )}
        </Sample>

        <Sample
          app="sb"
          job="avisos"
          title="Toast"
          code="toast() · toast.error()"
          note={
            <>
              El icono cambia con el tipo y se lee en claro y en oscuro. <code>ToastHost</code> vive una sola
              vez en el layout; los componentes sólo llaman a <code>toast()</code>.
            </>
          }
        >
          <Button variant="neutral" onClick={() => toast("Transferencia enviada")}>
            <Ico name="check" size={16} /> Aviso de éxito
          </Button>
          <Button variant="neutral" onClick={() => toast.error("No se pudo enviar")}>
            <Ico name="alert" size={16} /> Aviso de error
          </Button>
          <ToastHost />
        </Sample>
      </Section>

      <Section
        id="sb-estados"
        kicker="Primitivas"
        title="Progreso, carga y vacío"
        lead={
          <>
            <code>Stepper</code> gobierna los flujos de varios pasos; el esqueleto imita la forma real de la
            tarjeta, nunca un rectángulo genérico. Starbank no tiene estado vacío propio.
          </>
        }
      >
        <Sample
          app="sb"
          job="progreso"
          title="Pasos"
          code="<Stepper steps current>"
          col
          note={
            <>
              Los pasos completados van en verde <code>sb-pos</code>, el activo en azul de marca y los
              futuros en gris.
            </>
          }
        >
          <div className="w-full">
            <Stepper steps={STEPS} current={step} />
            <div className="flex items-center gap-2">
              <Button variant="neutral" size="sm" onClick={() => setStep((n) => Math.max(0, n - 1))}>
                <Ico name="arrL" size={14} /> Atrás
              </Button>
              <Button variant="accent" size="sm" onClick={() => setStep((n) => Math.min(STEPS.length - 1, n + 1))}>
                Siguiente <Ico name="arrR" size={14} />
              </Button>
            </div>
          </div>
        </Sample>

        <Sample app="sb" job="vacio" title="Esqueleto" code="<Skeleton className>" col>
          <div className="grid w-full gap-4 sm:grid-cols-2">
            <Card>
              <CardBody>
                <div className="flex items-center gap-3">
                  <Skeleton className="size-9 rounded-full" />
                  <div className="flex-1">
                    <Skeleton className="mb-2 h-3.5 w-1/2" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                  <Skeleton className="h-4 w-16" />
                </div>
                <Skeleton className="h-[3.75rem] w-full" />
              </CardBody>
            </Card>
            <Card>
              <CardBody>
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-7 w-40" />
                <Skeleton className="h-3 w-32" />
              </CardBody>
            </Card>
          </div>
        </Sample>
      </Section>

      <Section
        id="sb-avatares"
        kicker="Starbank"
        title="Avatares"
        lead={
          <>
            <code>Avatar</code> es la pieza tonta (imagen o monograma). <code>EntityAvatar</code> resuelve la
            URL real y degrada sola: una cuenta secundaria sin imagen cae al monograma con color derivado del
            id; una principal, a la cabeza de repuesto.
          </>
        }
      >
        <Sample app="sb" title="Avatar" code="<Avatar initials color size square>">
          <Avatar initials="RD" size={28} />
          <Avatar initials="TE" color="#8b5cf6" size={36} />
          <Avatar initials="LP" color="#10b981" size={44} />
          <Avatar initials="GC" color="#f59e0b" size={56} />
          <Avatar initials="AB" color="#06b6d4" size={56} square />
        </Sample>

        <Sample
          app="sb"
          title="Cuenta y contacto"
          code="<AccountAvatar> · <ContactAvatar>"
          note={
            <>
              La tercera pieza es la degradación en directo: <code>ContactAvatar</code> de una cuenta
              secundaria sin imagen intenta su ruta, falla y cae al monograma. Es el comportamiento real, no
              un mock.
            </>
          }
        >
          <div className="flex flex-wrap items-center gap-6">
            {SB_ACCOUNTS.map((account) => (
              <div key={account.id} className="flex items-center gap-2.5">
                <AccountAvatar account={account} size={44} />
                <div className="text-[0.75rem] leading-tight">
                  <div className="font-semibold text-sb-fg">{account.name}</div>
                  <div className="text-sb-fg-muted">{account.type === "MAIN" ? "Principal" : "Secundaria"}</div>
                </div>
              </div>
            ))}
            <div className="flex items-center gap-2.5">
              <ContactAvatar name="Gimnasio_Celeste" type="SECONDARY" id={7} size={44} />
              <div className="text-[0.75rem] leading-tight">
                <div className="font-semibold text-sb-fg">Gimnasio Celeste</div>
                <div className="text-sb-fg-muted">Sin imagen → monograma</div>
              </div>
            </div>
            <EntityAvatar type="SECONDARY" name="Teras" id={2} size={44} square />
          </div>
        </Sample>
      </Section>

      <Section
        id="sb-cabeceras"
        kicker="Starbank"
        title="Cabeceras"
        lead={
          <>
            Un solo <code>PageHeader</code> por ruta, siempre lo primero del contenido. Las acciones se
            alinean con la línea base del título.
          </>
        }
      >
        <Sample
          app="sb"
          title="Cabecera de página"
          code="<PageHeader title sub actions>"
          col
          note={
            <>
              Un solo <code>PageHeader</code> por ruta, siempre lo primero del contenido. Las acciones se
              alinean con la línea base del título.
            </>
          }
        >
          <PageHeader
            title="Transferencias"
            sub="Envía dinero a cualquier cuenta de la región"
            actions={
              <>
                <Button variant="neutral" size="sm">
                  <Ico name="download" size={15} /> Exportar
                </Button>
                <Button variant="accent" size="sm">
                  <Ico name="send" size={15} /> Nueva
                </Button>
              </>
            }
          />
        </Sample>
      </Section>
    </>
  )
}
