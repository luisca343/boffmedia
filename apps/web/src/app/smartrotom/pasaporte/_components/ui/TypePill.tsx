// PAPER. The type inks are the classic Pokémon palette — they are NOT security inks and
// do not follow the chapter accent.

import { cn } from "@/lib/utils"

/**
 * A literal map, applied through inline `style`. `bg-${type}` would compile to nothing at
 * all, and eighteen full class strings for a value that arrives as free-form text
 * from the game server would be eighteen ways to miss.
 *
 * Accents and case are normalised because the server sends the Spanish names as typed
 * ("Eléctrico", "electrico", "ELÉCTRICO" are one type).
 */
const TYPE_INK: Record<string, string> = {
  normal: "#a8a878",
  roca: "#b8a038",
  planta: "#78c850",
  agua: "#6890f0",
  fuego: "#f08030",
  electrico: "#f8d030",
  veneno: "#a040a0",
  psiquico: "#f85888",
  bicho: "#a8b820",
  hielo: "#98d8d8",
  dragon: "#7038f8",
  siniestro: "#705848",
  hada: "#ee99ac",
  lucha: "#c03028",
  acero: "#b8b8d0",
  fantasma: "#705898",
  tierra: "#e0c068",
  volador: "#a890f0",
}

/**
 * Label ink per type, picked by WCAG contrast against the fill above: white where it
 * clears 4.5, the desk's near-black (#190f08) everywhere else. Ratios, white / dark:
 * normal 2.5/7.7 roca 2.6/7.3 planta 2.1/9.1 agua 3.1/6.1 fuego 2.7/7.0 electrico 1.5/12.6
 * veneno 5.6/3.4 psiquico 3.1/6.1 bicho 2.2/8.6 hielo 1.6/11.8 dragon 5.8/3.2
 * siniestro 6.6/2.9 hada 2.2/8.8 lucha 5.7/3.3 acero 1.9/9.7 fantasma 5.9/3.2
 * tierra 1.8/10.7 volador 2.7/7.1 unknown 4.0/4.7. Every pick is 4.5 or better.
 */
const WHITE = "#ffffff"
const DARK = "#190f08"
const TYPE_TEXT: Record<string, string> = {
  normal: DARK,
  roca: DARK,
  planta: DARK,
  agua: DARK,
  fuego: DARK,
  electrico: DARK,
  veneno: WHITE,
  psiquico: DARK,
  bicho: DARK,
  hielo: DARK,
  dragon: WHITE,
  siniestro: WHITE,
  hada: DARK,
  lucha: WHITE,
  acero: DARK,
  fantasma: WHITE,
  tierra: DARK,
  volador: DARK,
}
const UNKNOWN_TEXT = DARK

/** Unknown type: the faint ink, so an unmapped name still reads as a pill and not as void. */
const UNKNOWN = "#8a7d68"

function key(type: string): string {
  return type
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
}

export function TypePill({ type, className }: { type: string; className?: string }) {
  return (
    // unslop-anything-ignore tracked-caps-label
    <span
      style={{ background: TYPE_INK[key(type)] ?? UNKNOWN, color: TYPE_TEXT[key(type)] ?? UNKNOWN_TEXT }}
      className={cn(
        "inline-block rounded-[10px] px-[0.4375rem] py-[2px] text-[0.6875rem] font-bold uppercase tracking-[.08em]",
        className,
      )}
    >
      {type}
    </span>
  )
}
