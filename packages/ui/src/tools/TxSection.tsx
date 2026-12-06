import * as React from "react"
import { cn } from "../cn"
import { SectionHeader } from "../primitives/section-header"

export interface TxSectionProps {
  title: React.ReactNode
  count?: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  className?: string
  children: React.ReactNode
}

/** Standardised section block: accent-barred heading · dashed thread · mono count · actions slot.
 *  The header is the shared `SectionHeader` recipe. */
export function TxSection({ title, count, description, actions, className, children }: TxSectionProps) {
  return (
    <section className={cn("mt-11 first:mt-0", className)}>
      <SectionHeader title={title} description={description} count={count} actions={actions} className="mb-[1.125rem]" />
      {children}
    </section>
  )
}
