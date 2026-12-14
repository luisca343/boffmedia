/**
 * Renders Minecraft §-formatted text as coloured spans. The 16 §-codes are data, not a
 * fixed design-system palette, so they are the one place in Administración that is
 * allowed to paint with raw hex via inline `style` (SMARTROTOM_V3 hard rule #2) — darkened
 * from the game's bright palette so it stays legible on warm paper.
 */
export const MC_COLORS: Record<string, string> = {
  "0": "#1a1a1a",
  "1": "#1f2f8a",
  "2": "#1f6f1f",
  "3": "#0e7c84",
  "4": "#a01818",
  "5": "#8a1e8a",
  "6": "#b07400",
  "7": "#7a7259",
  "8": "#4c4430",
  "9": "#3b4fd6",
  a: "#2f9e2f",
  b: "#168a90",
  c: "#cf3a3a",
  d: "#bf3abf",
  e: "#a8841e",
  f: "#2a2517",
}

/** The 16 colour codes in game order. Their names live in i18n (`boletin.admin.megafonia.creator.colorNames`). */
export const MC_COLOR_CODES = Object.keys(MC_COLORS)

/** The style codes the voice creator offers. Their names live in i18n (`...creator.style`). */
export const MC_STYLE_CODES = ["l", "o", "n", "m", "r"] as const

/** True when black text reads better than white on this swatch. */
export function isLightColor(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16)
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
  return lum > 0.55
}

type Segment = {
  text: string
  color: string
  bold: boolean
  italic: boolean
  underline: boolean
  strike: boolean
}

// The un-coloured/§r base state is our own ink token, not a Minecraft colour — expressed
// as the Boletín kit ink variable (--i).
const BASE_COLOR = "var(--i)"

function parse(format: string): Segment[] {
  const out: Segment[] = []
  let cur: Omit<Segment, "text"> = { color: BASE_COLOR, bold: false, italic: false, underline: false, strike: false }
  let buf = ""
  const flush = () => {
    if (buf) out.push({ ...cur, text: buf })
    buf = ""
  }
  for (let i = 0; i < format.length; i++) {
    if (format[i] === "§" && i + 1 < format.length) {
      const c = format[++i].toLowerCase()
      flush()
      if (MC_COLORS[c]) cur = { ...cur, color: MC_COLORS[c] }
      else if (c === "l") cur = { ...cur, bold: true }
      else if (c === "o") cur = { ...cur, italic: true }
      else if (c === "n") cur = { ...cur, underline: true }
      else if (c === "m") cur = { ...cur, strike: true }
      else if (c === "r") cur = { color: BASE_COLOR, bold: false, italic: false, underline: false, strike: false }
    } else {
      buf += format[i]
    }
  }
  flush()
  return out
}

/** The game paints these colours on a dark chat strip: the paper table, lifted towards white so it still reads there. */
const onDarkColor = (color: string) => (color === BASE_COLOR ? "#fff" : `color-mix(in srgb, ${color} 40%, #fff)`)

export function MCText({ format, fallback = "…", onDark = false }: { format: string | undefined; fallback?: string; onDark?: boolean }) {
  if (!format) return <span className="mut">{fallback}</span>
  return (
    <span className="mono">
      {parse(format).map((seg, i) => (
        <span
          key={i}
          style={{
            color: onDark ? onDarkColor(seg.color) : seg.color,
            fontWeight: seg.bold ? 700 : 400,
            fontStyle: seg.italic ? "italic" : "normal",
            textDecoration: [seg.underline && "underline", seg.strike && "line-through"].filter(Boolean).join(" ") || "none",
          }}
        >
          {seg.text}
        </span>
      ))}
    </span>
  )
}
