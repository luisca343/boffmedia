import { type ClassValue, clsx } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

/** The v3 scale keys from `@boffmedia/tailwind-config` (fontSize, letterSpacing,
 *  boxShadow, zIndex). They are listed here rather than imported because that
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
  zIndex: ["sticky", "nav", "dropdown", "drawer", "tooltip", "modal", "float", "toast"],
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
    },
    conflictingClassGroups: {
      // @ts-ignore
      "text-color": ["text-shadow"],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return customTwMerge(clsx(inputs))
}
