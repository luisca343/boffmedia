/**
 * A player's face in the gift picker: their initial on a colour derived from the name, as Mina's
 * ranking does (no skin service). The same name always gets the same colour.
 */

/** A stable hue (0-359) from a player name. */
export function nameHue(name: string): number {
  let h = 0
  for (let i = 0; i < name.length; i += 1) h = (h * 31 + name.charCodeAt(i)) >>> 0
  return h % 360
}

/** The first letter, upper case; «?» for an empty name. */
export function nameInitial(name: string): string {
  return (name.trim()[0] ?? "?").toUpperCase()
}

/** The square's fill: dark enough for a white initial in both themes. */
export function nameColour(name: string): string {
  return `hsl(${nameHue(name)} 45% 40%)`
}
