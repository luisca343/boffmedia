"use client"

import * as React from "react"
import { Bar, Button, Medal, WaxSeal } from "@/app/smartrotom/pasaporte/_components/ui"
import { PasaporteLogroEntity, PasaporteStandingEntity } from "@boffmedia/shared"
import { Stamp } from "@/app/smartrotom/pasaporte/_components/chapters/Bitacora"
import { chapterVars } from "@/app/smartrotom/pasaporte/_utils/chapters"
import { badgeArt, sealInk } from "@/app/smartrotom/pasaporte/_utils/medals"
import type { LogroTier, StandingTier } from "@/app/smartrotom/pasaporte/_types"
import { Sample, Section } from "../showcase-shared"
import { Leaf, PS_DEMO_SEALS, PS_DEMO_STAMPS } from "./ps-demo"

/** The showcase is a static Spanish reference doc, not part of the Pasaporte app's own i18n. */
const TIER_LABEL: Record<LogroTier | StandingTier, string> = {
  bronce: "Bronce",
  plata: "Plata",
  oro: "Oro",
  platino: "Platino",
  diamante: "Diamante",
  maestro: "Maestro",
}

/**
 * Logros only reach `platino`; the season ladder carries on to `maestro`. Both come off the
 * API's own enums rather than from string literals — `LogroTier` and `StandingTier` are
 * aliases of the generated entity fields, so a rung renamed on the server breaks here at
 * compile time instead of painting an uncoloured medal.
 */
const LOGRO_TIERS: LogroTier[] = [
  PasaporteLogroEntity.tier.BRONCE,
  PasaporteLogroEntity.tier.PLATA,
  PasaporteLogroEntity.tier.ORO,
  PasaporteLogroEntity.tier.PLATINO,
]

const LADDER_TIERS: StandingTier[] = [
  PasaporteStandingEntity.tierKey.BRONCE,
  PasaporteStandingEntity.tierKey.PLATA,
  PasaporteStandingEntity.tierKey.ORO,
  PasaporteStandingEntity.tierKey.PLATINO,
  PasaporteStandingEntity.tierKey.DIAMANTE,
  PasaporteStandingEntity.tierKey.MAESTRO,
]

/**
 * The pieces that make the app a *document* rather than a profile page: what is struck into
 * the paper, what is inked onto it, and the runtime accent that lets one primitive be six
 * chapters.
 */
export function PsDocumentoChapter() {
  // Re-mounting the seals is the only way to see the strike, because the slam is an
  // entrance animation and entrances run once.
  const [strike, setStrike] = React.useState(0)

  return (
    <>
      <Section
        id="ps-lacres"
        kicker="Pasaporte · Documento"
        title="Sellos y medallas"
        lead={
          <>
            Un lacre se estampa <em>dentro</em> de la hoja — es lo más físico del libro. Ganado, es
            cera: el recorte festoneado, iluminado desde arriba a la izquierda, con el arte real de
            la medalla prensado encima. Sin ganar, es un <strong>gofrado ciego</strong>: una
            depresión en el papel, con un candado, iluminada <strong>desde abajo</strong>. Esa
            inversión de la luz es lo que hace que un hueco vacío se lea como «aquí no se estampó
            nada» y no como un botón desactivado — el estado nunca es sólo color: cambian la forma,
            la luz y el glifo.
          </>
        }
      >
        <Sample
          title="WaxSeal"
          code="<WaxSeal src alt earned tint slam />"
          app="ps"
          col
          note="La cera es un hash determinista del id de la medalla. Los logros NO tienen tipo ni elemento propio, así que no se puede pintar cada sello con el tipo del líder de gimnasio. Antes que inventarlo, la tinta se deriva del id: la misma medalla es siempre del mismo color, en todos los dispositivos. Es presentación, no dato: no se afirma nada sobre el gimnasio."
        >
          <Leaf accent="olive">
            <div className="flex flex-wrap items-end gap-6" key={strike}>
              {PS_DEMO_SEALS.map((seal) => (
                <div key={seal.id} className="flex flex-col items-center gap-2">
                  <WaxSeal
                    src={badgeArt(seal.icon)}
                    alt={seal.name}
                    earned={seal.earned}
                    tint={sealInk(seal.id)}
                    size={68}
                  />
                  <span className="text-center font-ps text-[0.6875rem] text-ps-ink-soft">
                    {seal.name}
                    <span className="block text-[0.6875rem] text-ps-ink-faint">
                      {seal.earned ? "sellada" : "sin sellar"}
                    </span>
                  </span>
                </div>
              ))}

              <div className="flex flex-col items-center gap-2">
                <WaxSeal
                  key={`slam-${strike}`}
                  src={badgeArt("gym_volcan")}
                  alt="Medalla Volcán"
                  earned
                  slam
                  tint={sealInk("gym_volcan")}
                  size={68}
                />
                <Button variant="paper" size="sm" onClick={() => setStrike((n) => n + 1)}>
                  Estampar de nuevo
                </Button>
              </div>
            </div>
          </Leaf>
        </Sample>

        <Sample
          title="Medal"
          code='<Medal tier locked size />'
          app="ps"
          col
          note="Una moneda acuñada. La moneda lee un color de metal, y Medal lo apunta al token del propio escalón en vez de a una segunda copia del color — una sola rampa de metales, declarada una vez, para que un logro de oro y un peldaño de oro no puedan divergir jamás. Los cuatro primeros son los metales de un logro; los seis, los de la escalera de temporada."
        >
          <Leaf accent="plum">
            <p className="mb-2 font-ps-mono text-[0.6875rem] uppercase tracking-[.2em] text-ps-ink-faint">
              Logros · cuatro metales
            </p>
            <div className="flex flex-wrap items-center gap-5">
              {LOGRO_TIERS.map((tier) => (
                <div key={tier} className="flex flex-col items-center gap-1.5">
                  <Medal tier={tier} size={48} />
                  <span className="font-ps text-[0.6875rem] text-ps-ink-soft">{TIER_LABEL[tier]}</span>
                </div>
              ))}
              <div className="flex flex-col items-center gap-1.5">
                <Medal tier={PasaporteLogroEntity.tier.ORO} locked size={48} />
                <span className="font-ps text-[0.6875rem] text-ps-ink-faint">Bloqueado</span>
              </div>
            </div>

            <p className="mb-2 mt-4 font-ps-mono text-[0.6875rem] uppercase tracking-[.2em] text-ps-ink-faint">
              Escalera de temporada · seis peldaños
            </p>
            <div className="flex flex-wrap items-center gap-4">
              {LADDER_TIERS.map((tier) => (
                <div key={tier} className="flex flex-col items-center gap-1.5">
                  <Medal tier={tier} size={38} />
                  <span className="font-ps text-[0.6875rem] text-ps-ink-soft">{TIER_LABEL[tier]}</span>
                </div>
              ))}
            </div>
          </Leaf>
        </Sample>
      </Section>

      <Section
        id="ps-visados"
        kicker="Pasaporte · Documento"
        title="Visados y marginalia"
        lead={
          <>
            La Bitácora no sale de ningún registro de «lugares visitados» — no existe. Un sello es un
            hecho <strong>real y fechado</strong> que puso al entrenador en un sitio: una medalla de
            gimnasio conseguida, o un trayecto de Taxi pagado. El libro de trayectos{" "}
            <em>es</em> el registro de viajes, así que la Bitácora lee los trayectos del propio Taxi y estampa la{" "}
            <em>primera</em> llegada
            a cada parada: un pasaporte sella una <em>entrada</em>, no cada trayecto.
          </>
        }
      >
        <Sample
          title="El sello de goma"
          code="<Stamp stamp index />"
          app="ps"
          col
          note="La forma y la inclinación se hashean del id — nunca se sortean. Un giro aleatorio se volvería a tirar en cada render, y un sello que se mueve al repintar la página no es tinta sobre papel: es una animación. Un filtro de ruido y desplazamiento es lo que lo hace leerse como goma y no como vector, y la mezcla por multiplicación lo hunde en el papel en vez de posarlo encima."
        >
          <Leaf accent="teal">
            <div className="flex flex-wrap items-center justify-center gap-3">
              {PS_DEMO_STAMPS.map((stamp, i) => (
                <Stamp key={stamp.id} stamp={stamp} index={i} />
              ))}
            </div>
          </Leaf>
        </Sample>
      </Section>

      <Section
        id="ps-acento"
        kicker="Pasaporte · Documento"
        title="El acento en tiempo de ejecución"
        lead={
          <>
            Una hoja de libro no sabe en qué capítulo está. Un capítulo pone{" "}
            <code>style={"{"}chapterVars(accent){"}"}</code> en su raíz, eso fija el par{" "}
            <code>--ps-chapter</code> / <code>--ps-chapter-deep</code>, y todo lo de dentro lo hereda
            por <code>text-ps-chapter-deep</code>. Los formularios y listas van reglados como un
            documento impreso: filetes de tinta al 22 %, sin cajas; las únicas cajas que quedan son
            objetos (el carné, la foto, las papeletas).
          </>
        }
      >
        <Sample
          title="Una misma hoja reglada, dos tintas"
          code="chapterVars('oxblood') vs chapterVars('plum')"
          app="ps"
          col
        >
          <div className="grid w-full grid-cols-1 gap-4 lg:grid-cols-2">
            <RuledLeaf accent="oxblood" heading="Identidad" figure="182,4" caption="km recorridos" pct={62} />
            <RuledLeaf accent="plum" heading="Logros" figure="1.240" caption="puntos de 3.000" pct={41} />
          </div>
        </Sample>
      </Section>
    </>
  )
}

/** A ruled leaf: chapter heading over a rule, two dotted rows, one figure, one bar. */
function RuledLeaf({
  accent,
  heading,
  figure,
  caption,
  pct,
}: {
  accent: "oxblood" | "plum"
  heading: string
  figure: string
  caption: string
  pct: number
}) {
  return (
    <Leaf accent={accent}>
      <h4 className="flex items-baseline justify-between gap-2 border-b border-ps-ink/22 pb-1 font-ps-ceremony text-[1.25rem] text-ps-chapter-deep">
        {heading}
        <span className="font-ps-mono text-[0.6875rem] font-medium text-ps-ink-faint">Capítulo</span>
      </h4>
      <dl className="mt-1.5">
        {(
          [
            ["Titular", "Luisca"],
            ["Región", "Fukitsu"],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="flex justify-between gap-2 border-b border-dotted border-ps-ink/22 py-[3px] text-xs">
            <dt className="font-ps-mono font-medium text-ps-ink-faint">{k}</dt>
            <dd className="font-ps font-semibold text-ps-ink">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="ps-num mt-2.5 font-ps text-xl font-semibold leading-[1.15] text-ps-ink">{figure}</p>
      <p className="mb-2 font-ps text-[0.6875rem] text-ps-ink-soft">{caption}</p>
      <Bar value={pct} label={`${heading}: ${pct} %`} />
    </Leaf>
  )
}
