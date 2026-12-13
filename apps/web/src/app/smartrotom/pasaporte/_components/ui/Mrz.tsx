// PAPER. The machine-readable strip at the foot of an identity page and of the carné.

import { cn } from "@/lib/utils"

/**
 * Two fixed 44-character lines from `mrz()` (`_utils/mrz.ts`: name, region, trainer id, year,
 * `MED<nn>`, `COMP<nnn>`). OCR-B in spirit: tabular figures, one line per row and no wrapping —
 * an MRZ that reflows is not an MRZ. Tracking tightens by layout (`group/book` + `data-mode`),
 * and under the UV lamp (`data-uv="on"` on the book root) the strip goes teal-on-teal, the page
 * saying "this is the part being read".
 *
 * Decorative for assistive tech: every field is printed in words elsewhere on the page.
 */
export function Mrz({
  lines,
  inspecting = false,
  className,
}: {
  lines: string[]
  /** Force the lamp look without the lamp (the styleguide's demo); the book uses `data-uv`. */
  inspecting?: boolean
  className?: string
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "ps-num mt-auto grid overflow-hidden whitespace-nowrap border-t border-ps-ink/22 pt-2",
        "bg-transparent font-ps-mono text-[0.6875rem] font-medium leading-[1.5] tracking-[.12em] text-ps-ink-soft",
        "transition-colors duration-300",
        "group-data-[mode=narrow]/book:tracking-[.03em] group-data-[pw=362]/book:tracking-[.03em]",
        "group-data-[pw=336]/book:tracking-normal",
        "group-data-[pw=320]/book:text-[0.65625rem] group-data-[pw=320]/book:tracking-normal",
        "group-data-[pw=296]/book:text-[0.59375rem] group-data-[pw=296]/book:tracking-normal",
        "[[data-uv=on]_&]:bg-ps-teal/[.08] [[data-uv=on]_&]:text-ps-teal-deep",
        inspecting && "bg-ps-teal/[.08] text-ps-teal-deep",
        className,
      )}
    >
      {lines.map((line, i) => (
        <div key={i}>{line}</div>
      ))}
    </div>
  )
}
