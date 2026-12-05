"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon, Button } from "@boffmedia/ui"
import { TvCP } from "../TvCP"
import { CTA_MONO, CTA_ROW, GLARE, PRI_GLOW } from "../landing-shared"
import { tv3ToolCount, tv3ToolsFor } from "../landing-data"
import { useToolAccessView } from "@/components/boffmedia/ui/tools/ToolAccessProvider"

export function TvTools() {
  const t = useTranslations("boffmedia.landing.tools")
  const view = useToolAccessView()
  const tools = React.useMemo(() => tv3ToolsFor(view), [view])
  const toolCount = React.useMemo(() => tv3ToolCount(view), [view])
  return (
    <TvCP
      id="tv-cp3"
      n="03"
      side="l"
      title={t.rich("title", { em: (chunks) => <em>{chunks}</em> })}
      lead={t("lead")}
    >
      <div className=" border border-solid border-line backdrop-blur-[6px] [background:rgba(10,12,16,0.5)] cut-tag cut-tag-edge [--cut-tag:12px] [[data-theme=light]_&]:[background:rgba(255,255,255,0.55)]">
        <div className="flex items-center gap-2.5 border-b border-solid border-line bg-base-deep px-3.5 py-[0.6875rem]" aria-hidden="true">
          <span className="flex gap-[0.3125rem]">
            <i className="h-[0.5625rem] w-[0.5625rem] rounded-full bg-line-2" />
            <i className="h-[0.5625rem] w-[0.5625rem] rounded-full bg-line-2" />
            <i className="h-[0.5625rem] w-[0.5625rem] rounded-full bg-line-2" />
          </span>
          <b className="font-mono text-12 font-semibold leading-none tracking-display text-[#9aa3b2]">toolkit.boff</b>
          <span className="ml-auto inline-flex items-center gap-[0.4375rem] font-mono text-10 font-semibold uppercase leading-none tracking-caps text-[rgba(var(--zr),var(--zg),var(--zb),1)] transition-colors duration-[260ms] ease-linear">
            <i className="h-1.5 w-1.5 rounded-full bg-current animate-[lv4-blink_1.6s_infinite] motion-reduce:animate-none" />{t("modulesActive", { count: tools.length })}
          </span>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(15rem,1fr))] gap-px bg-line max-[520px]:grid-cols-1">
          {tools.map((tool, i) => (
            <Link
              href={tool.href}
              key={tool.ix}
              data-glare
              data-tilt-fx
              className={cn(
                // An odd last tile spans the row instead of leaving an empty cell.
                "group/mod relative flex items-start gap-3.5 [&:last-child:nth-child(odd)]:col-span-full overflow-hidden bg-panel px-4 pb-[1.125rem] pt-4 no-underline transition-[background] duration-[260ms] ease-[cubic-bezier(0.2,0.7,0.3,1)] hover:bg-panel-2",
                GLARE,
              )}
            >
              <span className="grid h-[2.625rem] w-[2.625rem] flex-none place-items-center border border-solid border-line-2 bg-[rgba(var(--zr),var(--zg),var(--zb),0.08)] text-[rgba(var(--zr),var(--zg),var(--zb),1)] transition-[background,box-shadow] duration-[260ms] cut-tag cut-tag-edge [--cut-line:var(--line-2)] group-hover/mod:bg-[rgba(var(--zr),var(--zg),var(--zb),0.16)] group-hover/mod:shadow-[0_0_20px_rgba(var(--zr),var(--zg),var(--zb),0.3)]">
                <Icon name={tool.ic} size={20} />
              </span>
              <span className="flex min-w-0 flex-col gap-[0.3125rem]">
                <span className="flex items-baseline gap-2">
                  <i className="font-mono text-11 font-bold not-italic leading-none text-[rgba(var(--zr),var(--zg),var(--zb),1)]">
                    {/* By position: the catalogue ids skip tools this viewer cannot see. */}
                    {String(i + 1).padStart(2, "0")}
                  </i>
                  <b className="font-display text-16 font-bold uppercase leading-none tracking-text text-txt">{tool.tk ? t(`${tool.tk}.n`) : tool.n}</b>
                </span>
                <small className="font-body text-12 font-normal leading-[1.4] text-txt-muted">{tool.tk ? t(`${tool.tk}.d`) : tool.d}</small>
              </span>
              <span className="absolute right-3.5 top-4 -translate-x-1 text-txt-muted opacity-0 transition-[opacity,transform,color] duration-[140ms] group-hover/mod:translate-x-0 group-hover/mod:opacity-100 group-hover/mod:text-[rgba(var(--zr),var(--zg),var(--zb),1)]">
                <Icon name="arrow" size={15} />
              </span>
            </Link>
          ))}
        </div>
      </div>
      <div className={CTA_ROW}>
        <Button variant="pri" iconRight="arrow" href="/herramientas" className={PRI_GLOW}>
          {t("ctaOpen")}
        </Button>
        <span className={CTA_MONO}>{t("utilitiesActive", { count: toolCount })}</span>
      </div>
    </TvCP>
  )
}
