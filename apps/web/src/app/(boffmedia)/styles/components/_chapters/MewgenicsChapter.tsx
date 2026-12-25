"use client"

import * as React from "react"
import { Sample, Section } from "../showcase-shared"
import {
  MEW_COLLAR,
  MewButton,
  MewChip,
  MewCollarDot,
  MewField,
  MewHeading,
  MewIconTile,
  MewNote,
  MewPanel,
  MewPaperCard,
  MewSeg,
  MewState,
  MewStats,
  MewStepper,
  MewTag,
  MewText,
  type MewRec,
} from "@/components/boffmedia/ui/mewgenics"

// Demo records (mock — meta is static, no dataset, so art falls back to its monogram). [deferred]
const ABILITY: MewRec = { id: "PounceAttack", name: "Zarpazo en salto", collar: "Fighter", group: "attack", starter: true, desc: "Salta hacia el objetivo y golpea con las garras, aplicando sangrado.", cost: { mana: 5 } as MewRec["cost"] }
const ITEM: MewRec = { id: "SkullCap", name: "Casco de calavera", kind: "head", rarity: "rare", shield: 4, desc: "Otorga escudo al inicio del combate. Se rompe cuando el escudo se agota." }
const ENEMY: MewRec = { id: "Rat", name: "Ratilla", faction: "enemies", hp: 6, tip: "Corre en línea recta." }
const STATS = { strength: 7, dexterity: 5, constitution: 8, intelligence: 3, speed: 5, charisma: 5, luck: 5 }
const TEXT = "Se rompe al agotarse [img:shield]. {catname} obtiene +1 [img:int] el resto del combate."
const noop = () => {}

/** The skin's ground: every piece is drawn to stand on it or on a sheet. */
function Desk({ children }: { children: React.ReactNode }) {
  return <div className="mew-skin mp w-full p-6"><div className="flex w-full flex-col gap-5">{children}</div></div>
}

export function MewgenicsChapter() {
  const [q, setQ] = React.useState("Espinas")
  const [view, setView] = React.useState("cards")
  const [luck, setLuck] = React.useState(5)

  return (
    <>
      <Section
        id="mewpapel"
        kicker="Mewgenics"
        title="Cartas y casillas"
        statesSize="md"
        states={[
          { state: "interactive", children: <Desk><MewPaperCard cat="items" rec={ITEM} onOpen={noop} /></Desk> },
          { state: "selected", children: <Desk><MewPaperCard cat="items" rec={ITEM} active onOpen={noop} /></Desk> },
        ]}
        lead={<>La herramienta viste un lenguaje propio de <strong>papel y tinta</strong>: mesa oscura, cartas de papel con marco de tinta irregular, etiquetas de cartón y la gema de maná del juego. Vive en <code>mew-skin.css</code>, dentro del paquete, y no sale de él.</>}
      >
        <Sample title="MewPaperCard" code="<MewPaperCard cat rec active favorite />" note="Cara por defecto de la lista. La gema lleva el coste de maná; el corazón, los favoritos." col>
          <Desk>
            <div className="mp-pgrid">
              <MewPaperCard cat="abilities" rec={ABILITY} onOpen={noop} />
              <MewPaperCard cat="items" rec={ITEM} favorite onOpen={noop} />
              <MewPaperCard cat="characters" rec={ENEMY} active onOpen={noop} />
            </div>
          </Desk>
        </Sample>
        <Sample title="MewIconTile" code="<MewIconTile cat rec note />" note="Arte en un pocillo de papel y nota al pasar el cursor. La esquina lleva el color del collar o la rareza." col>
          <Desk>
            <div className="mp-strip">
              <MewIconTile cat="abilities" rec={ABILITY} onOpen={noop} />
              <MewIconTile cat="items" rec={ITEM} favorite onOpen={noop} />
              <MewIconTile cat="characters" rec={ENEMY} active onOpen={noop} />
              <MewIconTile cat="keywords" rec={{ id: "Thorns", name: "Espinas" }} note="+2" onOpen={noop} />
            </div>
          </Desk>
        </Sample>
      </Section>

      <Section
        id="mewprimitivas"
        kicker="Mewgenics"
        title="Controles"
        states={{ none: "compuesto", see: "chips" }}
        lead={<>Botones con marco de tinta, pestañas rotuladas a mano, etiquetas de equipaje para filtrar y el buscador. El foco lo pone la piel: mostaza sobre la mesa, azul sobre papel.</>}
      >
        <Sample title="Botones" code="<MewButton variant size icon />" col>
          <Desk>
            <div className="mp-row">
              <MewButton variant="mustard">Aleatorio</MewButton>
              <MewButton icon="link">Copiar enlace</MewButton>
              <MewButton size="sm" selected>Elegido</MewButton>
              <MewButton variant="ink">Ver la clase</MewButton>
              <MewButton disabled>Deshacer</MewButton>
            </div>
          </Desk>
        </Sample>
        <Sample title="Buscador, pestañas y contador" code="<MewField /> · <MewSeg /> · <MewStepper />" col>
          <Desk>
            <MewField value={q} onChange={setQ} placeholder="Busca una habilidad…" clearLabel="Limpiar" shortcut="/" />
            <div className="mp-row">
              <div className="mp-segs">
                {[["cards", "Cartas"], ["icons", "Iconos"], ["rows", "Filas"]].map(([v, l]) => <MewSeg key={v} on={view === v} onClick={() => setView(v)}>{l}</MewSeg>)}
              </div>
              <MewStepper value={luck} onChange={setLuck} label="Suerte" />
            </div>
          </Desk>
        </Sample>
        <Sample title="Etiquetas de filtro" code="<MewChip on glyph dot />" note="El agujero de la etiqueta lleva el lacre de la rareza." col>
          <Desk>
            <div className="mp-chips">
              <MewChip on onClick={noop}>Rareza: todo</MewChip>
              <MewChip on={false} dot="#9a958c" onClick={noop}>Común</MewChip>
              <MewChip on={false} dot="#4f74b8" onClick={noop}>Raro</MewChip>
              <MewChip on={false} dot="#a05ccf" onClick={noop}>Muy raro</MewChip>
            </div>
          </Desk>
        </Sample>
      </Section>

      <Section
        id="mewatoms"
        kicker="Mewgenics"
        title="Collares y sellos"
        states={{ none: "solo-lectura" }}
        lead={<>Cada clase es un <strong>collar</strong>: un color de esmalte y un glifo del juego. Los sellos dicen qué es una entrada; el tono solo aparece cuando significa algo.</>}
      >
        <Sample title="MewCollarDot" code="<MewCollarDot id />" col>
          <Desk>
            <div className="mp-row">
              {Object.keys(MEW_COLLAR).map((id) => <span key={id} className="mp-row"><MewCollarDot id={id} /><span className="mp-aside">{id}</span></span>)}
            </div>
          </Desk>
        </Sample>
        <Sample title="MewTag" code="<MewTag tone />" col>
          <div className="mew-skin mp w-full p-6">
            <div className="mp-box mp-slips"><MewTag>Neutro</MewTag><MewTag tone="good">Especial</MewTag><MewTag tone="warn">Consumible</MewTag><MewTag tone="bad">Parásito</MewTag></div>
          </div>
        </Sample>
      </Section>

      <Section
        id="meweffects"
        kicker="Mewgenics"
        title="Hoja de una entrada"
        states={{ none: "solo-lectura" }}
        lead={<>Las secciones de la ficha se subrayan con lápiz azul. <code>&lt;MewText&gt;</code> cambia los tokens del juego por su icono; <code>&lt;MewStats&gt;</code> dibuja las estadísticas a tinta.</>}
      >
        <Sample title="MewPanel · MewText · MewStats · MewNote" code="<MewPanel title count>" col>
          <Desk>
            <div className="mp-box mp-sec">
              <MewHeading level={2} title={ITEM.name} note="ejemplo" />
              <MewPanel title="Descripción"><p><MewText>{TEXT}</MewText></p></MewPanel>
              <MewPanel title="Estadísticas" count={7}><MewStats stats={STATS} /></MewPanel>
              <MewNote>Una nota al margen, escrita a mano.</MewNote>
            </div>
          </Desk>
        </Sample>
      </Section>

      <Section
        id="mewpopover"
        kicker="Mewgenics"
        title="Vacío y error"
        states={{ none: "solo-lectura" }}
        lead={<>Una hoja con un sello: qué ha pasado y la acción que lo arregla.</>}
      >
        <Sample title="MewState" code="<MewState icon title lead action />" col>
          <Desk>
            <MewState icon="search" title="Nada coincide con tu búsqueda" lead="Prueba con menos letras o quita algún filtro." action={<MewButton>Quitar filtros</MewButton>} />
          </Desk>
        </Sample>
      </Section>
    </>
  )
}
