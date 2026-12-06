"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { CAPTION, CAPTION_11, Icon, ToolHeader } from "@boffmedia/ui"
import { PageFrame } from "@/components/boffmedia/ui/layout/PageFrame"

export interface LegalSection {
  id: string
  title: string
  /** Each entry is a paragraph (string) or a bullet list (string[]). */
  body: (string | string[])[]
}

export interface LegalDocProps {
  title: string
  lead: string
  updated?: string
  tocLabel?: string
  sections: LegalSection[]
  /** Heading tag of the document title; the legal pages keep the default h1. */
  titleAs?: "h1" | "h2" | "h3"
}

export function LegalDoc({ title, lead, updated, tocLabel, sections, titleAs }: LegalDocProps) {
  const t = useTranslations("common.legal")
  const [active, setActive] = React.useState(sections[0]?.id)

  React.useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[]
    if (!els.length) return
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: "-100px 0px -66% 0px" },
    )
    els.forEach((el) => obs.observe(el))
    return () => obs.disconnect()
  }, [sections])

  return (
    <PageFrame>
      {/* Index header like every other list-of-sections page; the reading
          measure lives on the body column (74ch), not on the frame. */}
      <ToolHeader
        title={title}
        titleAs={titleAs}
        description={lead}
        meta={
          updated ? (
            <span className={cn(CAPTION_11, "inline-flex items-center gap-2 text-txt-muted")}>
              <Icon name="clock" size={14} className="text-accent" />
              {updated}
            </span>
          ) : undefined
        }
        className="mb-[2.125rem]"
      />

      <div className="grid items-start gap-10 [grid-template-columns:14.75rem_1fr] max-[900px]:grid-cols-1 max-[900px]:gap-6">
        {/* sticky TOC */}
        <aside className="sticky top-[5.75rem] max-[900px]:static">
          <span className={cn(CAPTION, "mb-3.5 block pl-3.5 text-txt-dim")}>
            {tocLabel ?? t("tocLabel")}
          </span>
          <nav className="grid border-l border-line max-[900px]:auto-cols-max max-[900px]:grid-flow-col max-[900px]:overflow-x-auto max-[900px]:border-l-0 max-[900px]:border-b max-[900px]:border-line">
            {sections.map((s, i) => {
              const on = active === s.id
              return (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  className={cn(
                    "-ml-px flex items-baseline gap-2.5 border-l-2 border-transparent px-3.5 py-2.5 font-body text-13/[1.35] no-underline focus-ring transition-colors duration-fast",
                    "max-[900px]:ml-0 max-[900px]:whitespace-nowrap max-[900px]:border-l-0 max-[900px]:border-b-2",
                    on ? "border-accent text-txt max-[900px]:border-b-accent" : "text-txt-muted hover:text-txt",
                  )}
                >
                  <span className={cn("flex-none font-mono text-10/none font-semibold", on ? "text-accent" : "text-txt-dim")}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {s.title}
                </a>
              )
            })}
          </nav>
        </aside>

        {/* body */}
        <div className="min-w-0 max-w-[74ch]">
          {sections.map((s, i) => (
            <section
              key={s.id}
              id={s.id}
              className="mb-10 scroll-mt-[100px] border-b border-line pb-10 last-of-type:mb-0 last-of-type:border-b-0"
            >
              <div className="mb-[1.125rem] flex items-center gap-4">
                <span className="grid h-11 w-11 flex-none place-items-center border border-solid border-accent-line bg-accent-soft font-display text-20/none font-extrabold italic text-accent cut-seal cut-seal-edge [--cut-line:var(--accent-line)] seal-8">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h2 className="text-[clamp(1.375rem,3vw,1.6875rem)]/[1.02]">{s.title}</h2>
              </div>
              <div className="[&>*+*]:mt-4">
                {s.body.map((b, j) =>
                  Array.isArray(b) ? (
                    <ul key={j} className="grid gap-[0.6875rem]">
                      {b.map((li, k) => (
                        <li key={k} className="relative pl-[1.875rem] font-body text-16/[1.6] text-txt text-pretty">
                          <span className="absolute left-0 top-[3px] grid h-[1.1875rem] w-[1.1875rem] place-items-center border border-solid border-accent-line bg-accent-soft text-accent cut-seal cut-seal-edge [--cut-line:var(--accent-line)] seal-4">
                            <Icon name="check" size={12} />
                          </span>
                          {li}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p key={j} className="font-body text-18/[1.7] text-txt text-pretty">
                      {b}
                    </p>
                  ),
                )}
              </div>
            </section>
          ))}
        </div>
      </div>
    </PageFrame>
  )
}
