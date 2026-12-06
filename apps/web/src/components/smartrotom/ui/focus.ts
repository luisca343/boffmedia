/**
 * Keyboard focus for the SmartRotom chrome: one recipe per shape, one colour (--sr-focus).
 * Both ride the shared `focus-*` recipes from @boffmedia/tailwind-config and only re-point
 * their colour, so there is no second implementation to drift.
 *
 *  SR_FOCUS_CUT   a `cut` clip with a real border + `cut-edge-slant` stroke. The clip-path removes
 *                 any outline with the corner it cuts, so the border and the stroke turn
 *                 --sr-focus instead and thicken to 3px: the line follows all four edges,
 *                 slants included. A variant with no stroke at rest must keep its border
 *                 (transparent) and `--cut-line` so the recolour has something to show.
 *  SR_FOCUS_RING  no clip-path. A 2px --sr-focus outline, offset 3px.
 */
export const SR_FOCUS_CUT = "focus-edge [--focus-line:var(--sr-focus)] focus-visible:[--cut-w:3px]"
export const SR_FOCUS_RING = "focus-ring [--focus-line:var(--sr-focus)]"
