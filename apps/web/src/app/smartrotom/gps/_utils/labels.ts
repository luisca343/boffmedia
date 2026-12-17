/**
 * Places node names on the plan without letting them overlap each other, the player's label or the
 * pin. Names are tried in four spots around their node; a name with no free spot is left out (the
 * node dot stays), because two names printed on top of each other read as neither.
 */
export type Box = { x: number; y: number; width: number; height: number }
export type Placed = { x: number; y: number; anchor: "start" | "end" }

const HEIGHT = 20
/** Bold 17 px text is a little over half an em per character; slightly generous so names never touch. */
export const textWidth = (text: string, fontSize = 17) => Math.ceil(text.length * fontSize * 0.6)

const overlaps = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

/** The box a label occupies when its baseline starts (or ends, for "end") at x, y. */
export function labelBox(text: string, x: number, y: number, anchor: "start" | "end" = "start"): Box {
  const width = textWidth(text)
  return { x: anchor === "start" ? x : x - width, y: y - HEIGHT + 4, width, height: HEIGHT }
}

export function placeLabels(points: { x: number; y: number; label: string }[], reserved: Box[]): (Placed | null)[] {
  const taken = [...reserved]
  return points.map(({ x, y, label }) => {
    if (!label) return null
    const spots: Placed[] = [
      { x: x + 12, y: y - 12, anchor: "start" },
      { x: x + 12, y: y + 24, anchor: "start" },
      { x: x - 12, y: y - 12, anchor: "end" },
      { x: x - 12, y: y + 24, anchor: "end" },
    ]
    for (const spot of spots) {
      const box = labelBox(label, spot.x, spot.y, spot.anchor)
      if (taken.some((other) => overlaps(box, other))) continue
      taken.push(box)
      return spot
    }
    return null
  })
}
