import * as React from "react"

/** The north marker of the map (design 81): a white disc with an arrow over «N». Decorative apart from its name. */
export function GpCompass({ label }: { label: string }) {
  return (
    <span
      role="img"
      aria-label={label}
      className="grid h-[52px] w-[52px] place-items-center rounded-full bg-white text-gp-ink shadow-[0_6px_16px_-6px_rgb(24_55_74/0.55)]"
    >
      <span aria-hidden className="flex flex-col items-center leading-none">
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-gp-ink">
          <path d="M12 3 19 19 12 15 5 19Z" />
        </svg>
        <span className="mt-0.5 text-[0.875rem] font-extrabold">N</span>
      </span>
    </span>
  )
}
