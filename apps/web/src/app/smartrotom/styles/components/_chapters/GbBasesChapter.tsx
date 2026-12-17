"use client"

import { Stamp } from "@/app/smartrotom/gobierno/_components/boletin"
import { Sample, Section, Swatches } from "../showcase-shared"

/** Gobierno foundations: the gazette paper and ink, the state colours, the type voices and the grid. */
export function GbBasesChapter() {
  return (
    <>
      <Section
        id="gb-papel"
        kicker="Gobierno"
        title="Papel y tinta"
        lead={<>Papel cálido y tinta negra, como un boletín. Los estados llevan también texto e icono: el color nunca va solo.</>}
      >
        <Sample title="Superficies" code="--g · --p · --h · --h2 · --hv" app="gb" canvas={false}>
          <Swatches
            tokens={[
              ["bg-[var(--g)]", "Papel"],
              ["bg-[var(--p)]", "Hoja"],
              ["bg-[var(--hv)]", "Pasar el cursor"],
              ["bg-[var(--h2)]", "Regla suave"],
              ["bg-[var(--h)]", "Regla"],
            ]}
          />
        </Sample>
        <Sample title="Tinta y estado" code="--i · --m · --ok · --bad · --pend · --live" app="gb" canvas={false}>
          <Swatches
            tokens={[
              ["bg-[var(--i)]", "Tinta"],
              ["bg-[var(--m)]", "Tinta secundaria"],
              ["bg-[var(--ok)]", "Abierto"],
              ["bg-[var(--bad)]", "Cerrado"],
              ["bg-[var(--pend)]", "En pausa"],
              ["bg-[var(--live)]", "Pendiente de verificar"],
            ]}
          />
        </Sample>
      </Section>

      <Section
        id="gb-sello"
        kicker="Gobierno"
        title="Sello y jerarquía"
        lead={<>El sello es el veredicto de una ficha. La jerarquía usa tres voces: Newsreader para titulares, Public Sans para lectura y IBM Plex Mono para referencias.</>}
      >
        <Sample title="Sello" code='<Stamp tone="ok|bad|pend|live|neu|gold" />' app="gb" canvas>
          <Stamp tone="ok">Abierto</Stamp>
          <Stamp tone="bad">Cerrado</Stamp>
          <Stamp tone="pend">En pausa</Stamp>
          <Stamp tone="live">Pendiente de verificar</Stamp>
          <Stamp tone="gold">Corte físico</Stamp>
          <Stamp tone="neu">Sin movimiento</Stamp>
        </Sample>
        <Sample title="Jerarquía" code=".kick · .h1 · .h2 · .mono" app="gb" canvas col>
          <p className="kick">Boletín oficial · Red viaria</p>
          <h3 className="h1">Costa de Teras</h3>
          <h4 className="h2">Plano y cierres del tramo</h4>
          <p>
            Texto de lectura con Public Sans. Una referencia de versión va en <span className="mono">versión 17</span>.
          </p>
        </Sample>
      </Section>

      <Section id="gb-escalas" kicker="Gobierno" title="Escalas" lead={<>Relleno de 28 px y ritmo de filas de 13 px en ventanas amplias. El texto no baja de 11 px.</>}>
        <Sample title="Relleno y ritmo" code="--pad: 28px · --rowy: 13px" app="gb" canvas col>
          <div className="w-full" style={{ padding: "var(--pad)", border: "1px dashed var(--h)" }}>
            <div style={{ padding: "var(--rowy) 0", borderTop: "1px solid var(--h2)" }}>Fila con relleno vertical de 13 px</div>
            <div style={{ padding: "var(--rowy) 0", borderTop: "1px solid var(--h2)" }}>Segunda fila, misma separación</div>
          </div>
        </Sample>
        <Sample title="Texto" code="11 · 12 · 14 · 18 · 28 px" app="gb" canvas col>
          <p style={{ fontSize: 11, margin: 0 }}>11 px · mínimo para texto de apoyo</p>
          <p style={{ fontSize: 12, margin: 0 }}>12 px · metadatos</p>
          <p style={{ fontSize: 14, margin: 0 }}>14 px · texto de control</p>
          <p style={{ fontSize: 18, margin: 0 }}>18 px · subtítulo</p>
          <p className="h2" style={{ margin: 0 }}>28 px · titular de sección</p>
        </Sample>
      </Section>

      <Section
        id="gb-tramas"
        kicker="Gobierno"
        title="Tramas"
        lead={<>Las tramas diferencian causas en el plano sin depender del color: una trama para cada tipo de cierre.</>}
      >
        <Sample title="Cierre, corte, pausa y pendiente" code="repeating-linear-gradient" app="gb" canvas>
          {[
            { label: "Cierre", bg: "repeating-linear-gradient(45deg, var(--bad) 0 2px, transparent 2px 7px)" },
            { label: "Corte físico", bg: "radial-gradient(var(--gold) 1.2px, transparent 1.6px) 0 0 / 6px 6px" },
            { label: "En pausa", bg: "repeating-linear-gradient(90deg, var(--pend) 0 2px, transparent 2px 6px)" },
            { label: "Pendiente", bg: "repeating-linear-gradient(0deg, var(--live) 0 1px, transparent 1px 5px)" },
          ].map((p) => (
            <div key={p.label} className="flex flex-col gap-1" style={{ width: 150 }}>
              <div style={{ height: 56, border: "1.5px solid var(--i)", background: `${p.bg}, var(--p)` }} />
              <span className="mono" style={{ fontSize: 12 }}>{p.label}</span>
            </div>
          ))}
        </Sample>
      </Section>

      <Section
        id="gb-densidad"
        kicker="Gobierno"
        title="Densidad"
        lead={<>Tres ventanas: amplia, estrecha (1180 px) y teléfono (720 px). La densidad baja y la columna pasa a una sola hoja, sin reducir el texto.</>}
      >
        <Sample title="Filas en ventana amplia y estrecha" code="gbq-narrow · gbq-phone" app="gb" canvas col>
          <div className="w-full">
            {["Costa de Teras · Tulipán – Rotonda Sur", "Sierra del Mirador · Puente – Mirador", "Camino del Puerto · Puerto – Faro"].map((row) => (
              <div key={row} className="flex items-center justify-between gap-3" style={{ padding: "var(--rowy) 0", borderTop: "1px solid var(--h2)" }}>
                <span>{row}</span>
                <span className="mono mut">abierto</span>
              </div>
            ))}
          </div>
        </Sample>
      </Section>

      <Section
        id="gb-foco"
        kicker="Gobierno"
        title="Foco"
        lead={<>El foco visible es un contorno verde desplazado. Se ve al teclado y nunca se quita, aunque el control esté activo.</>}
      >
        <Sample title="Contorno de foco" code=":focus-visible · outline 2px var(--ok)" app="gb" canvas>
          <button type="button" className="btn pri">Enfocar con Tab</button>
          <button type="button" className="btn" style={{ outline: "2px solid var(--ok)", outlineOffset: 2 }}>
            Foco visible
          </button>
          <a href="#gb-foco" style={{ color: "var(--ok)" }}>
            Enlace con subrayado
          </a>
        </Sample>
      </Section>
    </>
  )
}
