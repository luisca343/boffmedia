"use client"

import * as React from "react"
import { Sample, Section } from "../showcase-shared"
import {
  ComicBurst,
  FurretMascot,
  HeroArt,
  Marquee,
  Pill,
  SectionHeader,
  SpeechBubble,
  Sticker,
} from "../../../furrettoday/_components/ui"
import { ACCENT_HEX, FT_INK } from "../../../furrettoday/_utils/accents"

// Specimen copy only — the real screens read the newsroom. Nothing here is
// wired to data, and nothing here ships to a user.
const TICKER = [
  "CA-MI-NAR",
  "ABSOL DEMANDA A LOS MEDIOS",
  "CRISIS DIPLOMÁTICA EN JOHTO",
  "BLAINE ANUNCIA SU RETIRADA",
]

const BODY = `<p>Hay Pokémon que ganan torneos y Pokémon que ganan corazones. Furret pertenece, sin discusión, al segundo grupo. Sus estadísticas no impresionan a nadie y, sin embargo, lleva años apareciendo en avatares y carteles de torneos.</p>
<h2>Un cuerpo larguísimo y una promesa</h2>
<p>Furret mide 1.8 metros. En la práctica, eso significa que su silueta funciona casi como un <strong>logotipo</strong>.</p>
<blockquote>No fue elegido. Se eligió a sí mismo.</blockquote>`

export function FtQuioscoChapter() {
  return (
    <>
      <Section
        id="ft-vineta"
        kicker="Furret Today"
        title="Viñeta"
        lead="El vocabulario de cómic: la mascota, el estallido, el bocadillo y la pegatina. La mascota son tres imágenes por rol (logo, mascota, vacío), todas en un único archivo de configuración, `furretArt.ts`."
      >
        <Sample
          title="La mascota"
          code="FurretMascot size"
          app="ft"
          note="Un rol por uso: logo en el pie, mascota en portada y cartas, vacío en los estados sin datos. Cambiar o añadir imágenes se hace solo en furretArt.ts."
        >
          <div className="flex flex-wrap items-end gap-6">
            <FurretMascot role="logo" size={64} />
            <FurretMascot role="mascot" size={120} />
            <FurretMascot role="empty" size={180} />
          </div>
        </Sample>

        <Sample
          title="Estallidos, bocadillos y pegatinas"
          code="ComicBurst · SpeechBubble · Sticker bob"
          app="ft"
          note="El texto del estallido se dimensiona en proporción al tamaño (0,18×) para que la palabra siempre quepa entre las púas. Sobre rosa lleva tinta, no blanco."
        >
          <div className="flex flex-wrap items-center gap-8">
            <ComicBurst size={110} color={ACCENT_HEX.cyan} text="POW!" />
            <ComicBurst size={110} color={ACCENT_HEX.pink} textColor={FT_INK} text="NEW!" />
            <SpeechBubble>
              <span className="font-ft-display text-2xl leading-none">CA·MI·NAR</span>
              <div className="font-ft-deck text-[0.8125rem] italic text-ft-deck">
                (verbo. ver pág. 12)
              </div>
            </SpeechBubble>
            <Sticker bob>¡Exclusiva!</Sticker>
          </div>
        </Sample>

        <Sample
          title="Ticker"
          code="Marquee items variant label"
          app="ft"
          note={<>La pista lleva los titulares DOS veces y se desplaza exactamente -50%: la segunda copia cae donde empezaba la primera y el bucle no tiene costura. La mitad duplicada va con <code>aria-hidden</code> para que el lector de pantalla no lea los titulares dos veces.</>}
          padded={false}
        >
          <Marquee items={TICKER} variant="yellow" label="Titulares" />
          <Marquee items={TICKER} variant="pink" label="Titulares en rosa" />
        </Sample>
      </Section>

      <Section
        id="ft-portada"
        kicker="Furret Today"
        title="Portada"
        lead={<>La cabecera de sección y la ilustración de artículo. <code>HeroArt</code> enseña la imagen real cuando la redacción puso una; cuando no —que es lo normal— dibuja la ilustración de la casa, con lo que un artículo sin foto sigue pareciendo publicado.</>}
      >
        <Sample title="Cabecera de sección" code="SectionHeader eyebrow title number hint" app="ft">
          <SectionHeader
            eyebrow="Lo más leído esta semana"
            title="Las Tres en Boca de Todos"
            number="01"
            hint="↓ Desliza"
          />
        </Sample>

        <Sample
          title="Ilustración"
          code="HeroArt accent src mascot burst"
          app="ft"
          note={<>Sin <code>src</code> dibuja la trama del acento y la mascota. Una <code>imageUrl</code> rota cae en el mismo dibujo en vez de dejar un marco en blanco que rompería la rejilla.</>}
        >
          <div className="grid grid-cols-3 gap-3">
            <HeroArt accent="pink" burst="POW!" className="h-40 rounded-ft border-ft border-ft-ink" />
            <HeroArt accent="cyan" className="h-40 rounded-ft border-ft border-ft-ink" />
            <HeroArt
              accent="lime"
              mascot={false}
              className="h-40 rounded-ft border-ft border-ft-ink"
            />
          </div>
        </Sample>

        <Sample
          title="Portada de tinta"
          code="ft-cover-ink · ft-halftone-light · ft-halftone-mask"
          app="ft"
          note="La portada oscura es una SECCIÓN, no un tema: la app no tiene eje claro/oscuro."
          padded={false}
        >
          <div className="ft-cover-ink relative overflow-hidden p-8">
            <div
              className="ft-halftone-light ft-halftone-mask absolute inset-0 opacity-20"
              aria-hidden="true"
            />
            <div className="relative">
              <Pill variant="pink">Portada · Edición especial</Pill>
              <h3 className="font-ft-display mt-3 text-[clamp(2.5rem,6vw,4.5rem)] leading-[0.86] text-ft-yellow">
                La Dinastía Furret
              </h3>
              <p className="font-ft-deck mt-3 max-w-[46ch] text-xl italic text-white/85">
                Cómo un Pokémon de tipo normal se convirtió en la mascota de toda una
                comunidad.
              </p>
            </div>
          </div>
        </Sample>
      </Section>

      <Section
        id="ft-articulo"
        kicker="Furret Today"
        title="Artículo"
        lead={<>El cuerpo del artículo es HTML escrito en CKEditor, así que no controlamos ni una clase dentro: <code>ft-article</code> estiliza cada etiqueta (p, h2, strong, a, blockquote, img, figcaption) y <code>ft-dropcap</code> pone la capitular de cómic.</>}
      >
        <Sample
          title="Cuerpo"
          code="ft-article · ft-dropcap"
          app="ft"
          note={<>La negrita se pinta como un subrayado fluorescente sobre la palabra; la cita lleva filete rosa. Al inyectar, se quita el <code>&lt;h1&gt;</code> inicial: el cuerpo repite el titular y se imprimiría dos veces.</>}
        >
          <div
            className="ft-article ft-dropcap max-w-[62ch]"
            // xss-ok: `BODY` is the module-scope literal above, written by us.
            // No editor, no API, no user input — nothing to filter.
            dangerouslySetInnerHTML={{ __html: BODY }}
          />
        </Sample>
      </Section>
    </>
  )
}
