import * as React from "react"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { Icon } from "@boffmedia/ui"
import { RarityTag } from "@/components/boffmedia/ui/events/RarityTag"
import { RARITY, rarityVars } from "@/components/boffmedia/ui/events/events-util"
import type { TrophyData } from "./profile-data"

export type TrophyCardProps = TrophyData & { className?: string }

export function TrophyCard({ icon, name, meta, rare, rarity, done, locked, href, className }: TrophyCardProps) {
  const metal = rarityVars(rarity)
  const cls = cn(
    "relative block border border-solid border-line bg-panel-2 px-[0.875rem] pb-4 pt-5 text-center no-underline",
    href && "focus-edge",
    "cut-bl cut-edge-bl [--cut-e:16px] [--cut-line:var(--line)]",
    "transition-[border-color,background] duration-[140ms]",
    done && "border-accent-line [--cut-line:var(--accent-line)] hover:border-accent hover:[--cut-line:var(--accent)]",
    locked && "border-dashed bg-transparent hover:border-line-2",
    className,
  )
  const body = (
    <>
      {rarity && RARITY[rarity.toLowerCase()] ? (
        <RarityTag rarity={rarity} size="sm" className="absolute right-[0.5625rem] top-[0.5625rem]" />
      ) : rare && (
        <span className="absolute right-[0.5625rem] top-[0.5625rem] border border-solid border-accent-line bg-accent-soft px-1.5 py-1 font-mono text-8/none font-bold uppercase tracking-caps text-accent">
          {rare}
        </span>
      )}
      <span
        style={metal as React.CSSProperties | undefined}
        className={cn(
          "mx-auto grid h-[3.125rem] w-[3.125rem] place-items-center cut-seal cut-seal-edge [--cut:10px]",
          // The locked chamfer is stroked solid even though its sides are
          // dashed — a 10px stub cannot carry a legible dash pattern, and the
          // alternative is the corner reading as a gap.
          locked
            ? "border border-dashed border-line-2 [--cut-line:var(--line-2)] bg-transparent text-txt-dim"
            : metal
              ? "border border-solid border-[color:var(--rc)] [--cut-line:var(--rc)] bg-[color:var(--rs)] text-[color:var(--rc)]"
              : "border border-solid border-accent-line [--cut-line:var(--accent-line)] bg-accent-soft text-accent",
        )}
      >
        <Icon name={icon} size={24} />
      </span>
      <div
        className={cn(
          "mt-[0.8125rem] font-display text-13/[1.2] font-bold uppercase tracking-text",
          locked ? "text-txt-muted" : "text-txt",
        )}
      >
        {name}
      </div>
      {meta && (
        <div className="mt-1.5 font-mono text-9/[1.3] font-medium uppercase tracking-caps text-txt-muted">
          {meta}
        </div>
      )}
    </>
  )
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}

export interface TrophyCaseProps {
  trophies: TrophyData[]
  className?: string
}

export function TrophyCase({ trophies, className }: TrophyCaseProps) {
  return (
    <div className={cn("grid grid-cols-2 gap-2.5", className)}>
      {trophies.map((tr, i) => (
        <TrophyCard key={`${tr.name}-${i}`} {...tr} />
      ))}
    </div>
  )
}
