/**
 * Pasaporte's primitive library (`ps-*`). Chapters import from here and nowhere else.
 *
 * Every primitive belongs to exactly ONE of the app's two surfaces — the dark DESK the
 * book lies on, or the light PAPER inside it — and says which at the top of its file.
 * Desk ink on paper (and the reverse) renders invisible, so the split is load-bearing.
 */

// ── The desk ────────────────────────────────────────────────────────────────
export { Button, IconButton, type ButtonProps } from "./Button"
export { Icon, type IconName, type IconProps } from "./Icon"
export { Menu, Modal, Sheet } from "./Modal"
export { ThemedLayer } from "./ThemedLayer"

// ── The paper ───────────────────────────────────────────────────────────────
export { Bar } from "./Bar"
export { Medal } from "./Medal"
export { Mrz } from "./Mrz"
export { Skeleton } from "./Skeleton"
export { Sprite } from "./Sprite"
export { TypePill } from "./TypePill"
export { WaxSeal } from "./WaxSeal"
