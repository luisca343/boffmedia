import type { ReactNode } from "react"
import { TextLink } from "./TextLink"

/**
 * Section heading: h2 in the display face, an optional grey suffix
 * ("· España") and a right-hand link only when it has a destination.
 */
export function SectionHeader({
  title,
  suffix,
  linkLabel,
  linkHref,
  id,
  children,
}: {
  title: string
  suffix?: string
  linkLabel?: string
  linkHref?: string
  id?: string
  children?: ReactNode
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <h2 id={id} className="m-0 font-mtb-display text-mtb-h2 text-mtb-ink">
        {title}
        {suffix && (
          <>
            {" "}
            <span className="font-mtb text-mtb-meta font-normal tracking-normal text-mtb-ink-3">{suffix}</span>
          </>
        )}
      </h2>
      {linkHref && linkLabel ? (
        <TextLink href={linkHref} className="text-mtb-meta">
          {linkLabel}
        </TextLink>
      ) : (
        children
      )}
    </div>
  )
}
