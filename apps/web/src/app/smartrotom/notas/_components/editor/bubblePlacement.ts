// Floating format bubble placement. Pure, so it can be tested at the two sizes that matter:
// the 854x480 game window and a 390 phone. Coordinates are viewport pixels (the bubble's
// top-left), the caller positions it `fixed`.

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Size {
  w: number;
  h: number;
}

export interface Placement {
  x: number;
  y: number;
  side: "above" | "below";
}

/**
 * Above the selection when there is room, else below. x centres on the selection and is
 * clamped inside the viewport. `margin` keeps it off the edges, `gap` off the selection,
 * `topInset` reserves space under a fixed header.
 * When neither side has room (a selection that fills the viewport) it takes the side with
 * more room, clamped on screen: overlap is unavoidable there.
 */
export function place(
  selection: Rect,
  viewport: Size,
  bubble: Size,
  opts: { gap?: number; margin?: number; topInset?: number } = {},
): Placement {
  const { gap = 8, margin = 8, topInset = 0 } = opts;
  const minTop = Math.max(margin, topInset);

  const center = (selection.left + selection.right) / 2;
  const maxX = Math.max(margin, viewport.w - bubble.w - margin);
  const x = Math.round(Math.min(Math.max(center - bubble.w / 2, margin), maxX));

  const aboveY = selection.top - gap - bubble.h;
  const belowY = selection.bottom + gap;
  const maxY = Math.max(minTop, viewport.h - bubble.h - margin);

  if (aboveY >= minTop) return { x, y: Math.round(aboveY), side: "above" };
  if (belowY <= maxY) return { x, y: Math.round(belowY), side: "below" };

  const roomAbove = selection.top - minTop;
  const roomBelow = viewport.h - margin - selection.bottom;
  return roomAbove >= roomBelow
    ? { x, y: Math.round(Math.min(Math.max(aboveY, minTop), maxY)), side: "above" }
    : { x, y: Math.round(Math.min(Math.max(belowY, minTop), maxY)), side: "below" };
}

/** True when the placed bubble intersects the selection rectangle. */
export function overlaps(p: Placement, bubble: Size, selection: Rect): boolean {
  return (
    p.x < selection.right &&
    p.x + bubble.w > selection.left &&
    p.y < selection.bottom &&
    p.y + bubble.h > selection.top
  );
}
