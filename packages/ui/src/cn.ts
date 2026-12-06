import { type ClassValue, clsx } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

/** The v3 scale keys from `@boffmedia/tailwind-config` (fontSize, letterSpacing,
 *  boxShadow, zIndex (incl. the local-N paint layers), transitionDuration, transitionTimingFunction, opacity,
 *  animation, the scanline utilities, and the cut ladder). They are listed here rather than imported because that
 *  module pulls in `tailwindcss` itself, which has no business in a browser
 *  bundle; `cn.test.ts` fails if the two lists drift apart.
 *
 *  Without them tailwind-merge misreads the classes: `text-12` parses as a text
 *  COLOUR, so `cn("text-txt", "text-12")` drops the colour; and `z-modal` /
 *  `shadow-raise` / `tracking-caps` are not recognised at all, so a caller's
 *  override is kept beside the default and CSS order picks the winner. */
export const SCALE_KEYS = {
  fontSize: ["8", "9", "10", "11", "12", "13", "14", "15", "16", "18", "20", "22", "24", "28", "32", "36", "44", "54"],
  letterSpacing: ["snug", "text", "display", "caps", "caps-wide", "spread"],
  boxShadow: ["raise", "pop", "overlay"],
  zIndex: [
    "local-0",
    "local-1",
    "local-2",
    "local-3",
    "local-4",
    "local-5",
    "local-6",
    "section",
    "strip",
    "sticky",
    "nav",
    "dropdown",
    "drawer",
    "tooltip",
    "modal",
    "float",
    "toast",
  ],
  transitionDuration: ["fast", "med", "slow"],
  transitionTimingFunction: ["std", "emph"],
  opacity: ["disabled"],
  animation: ["fade"],
  /** The control height scale (`control-sm|md|lg` spacing keys). */
  control: ["control-sm", "control-md", "control-lg"],
  /** The cut ladder (`cutLadder` in base.ts): size classes per shape family. */
  cut: {
    chamfer: ["0", "4", "8", "12", "16"],
    corner: ["12", "16"],
    slant: ["4", "8", "12", "16"],
    seal: ["4", "8", "12"],
  },
  /** CRT overlay utilities (`scanlineUtilities` in base.ts). */
  scanlines: ["scanlines", "scanlines-soft"],
} as const

/** The text-shadow utilities are custom (see the `textShadow` plugin in the
 *  Tailwind config); tailwind-merge has to be told they conflict with text
 *  colour, or `cn()` keeps both and the later one silently wins. */
const customTwMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      // @ts-ignore
      "text-shadow": ["text-shadow-border1", "text-shadow-border2", "text-shadow-custom"],
      "font-size": [{ text: [...SCALE_KEYS.fontSize] }],
      tracking: [{ tracking: [...SCALE_KEYS.letterSpacing] }],
      shadow: [{ shadow: [...SCALE_KEYS.boxShadow] }],
      z: [{ z: [...SCALE_KEYS.zIndex] }],
      duration: [{ duration: [...SCALE_KEYS.transitionDuration] }],
      ease: [{ ease: [...SCALE_KEYS.transitionTimingFunction] }],
      opacity: [{ opacity: [...SCALE_KEYS.opacity] }],
      animate: [{ animate: [...SCALE_KEYS.animation] }],
      h: [{ h: [...SCALE_KEYS.control] }],
      "min-h": [{ "min-h": [...SCALE_KEYS.control] }],
      w: [{ w: [...SCALE_KEYS.control] }],
      "min-w": [{ "min-w": [...SCALE_KEYS.control] }],
      size: [{ size: [...SCALE_KEYS.control] }],
      "cut-chamfer": [{ chamfer: [...SCALE_KEYS.cut.chamfer] }],
      "cut-corner": [{ corner: [...SCALE_KEYS.cut.corner] }],
      "cut-slant": [{ slant: [...SCALE_KEYS.cut.slant] }],
      "cut-seal": [{ seal: [...SCALE_KEYS.cut.seal] }],
      // scanlines and scanlines-soft set the same four properties.
      scanlines: [...SCALE_KEYS.scanlines],
    },
    conflictingClassGroups: {
      // @ts-ignore
      "text-color": ["text-shadow"],
      // slant-N and seal-N both set --cut.
      "cut-slant": ["cut-seal"],
      "cut-seal": ["cut-slant"],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return customTwMerge(clsx(inputs))
}
