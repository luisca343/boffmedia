"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { CAPTION_11, Icon } from "@boffmedia/ui"
import { ArtImage } from "@/components/boffmedia/ui/tools/ArtImage"
import { EventStatusChip } from "./EventStatusChip"
import { Countdown } from "./Countdown"
import { EventOrganizer } from "./EventOrganizer"
import { eventStatus, type EventLike } from "./events-util"

/**
 * Full-bleed event-page header: art background + scanlines + type glyph, a flags
 * row (status · countdown · game · organizer), title and description.
 */
export function EventBanner({
  event,
  className,
  children,
  titleAs: Title = "h1",
}: {
  event: EventLike
  className?: string
  children?: React.ReactNode
  /** Heading tag of the title; the product pages keep the default h1. */
  titleAs?: "h1" | "h2" | "h3"
}) {
  const t = useTranslations("events")
  const status = eventStatus(event)
  const isServer = (event.type || "event") === "server"
  const hue = event.hue || "var(--accent)" // [deferred] no game→hue field

  return (
    <div
      style={{ "--ghue": hue } as React.CSSProperties}
      className={cn(
        "relative isolate flex min-h-[26.25rem] flex-col justify-end overflow-hidden border-b-[3px] border-[color-mix(in_srgb,var(--ghue)_75%,transparent)] bg-base-2",
        className,
      )}
    >
      <div className="absolute inset-0 z-local-0">
        <ArtImage
          src={event.banner || event.icon}
          alt=""
          fallback={
            <div className="absolute inset-0 grid place-items-center bg-panel-2">
              <Icon name={isServer ? "globe" : "trophy"} size={140} className="text-line-2" />
            </div>
          }
        />
      </div>
      <div className="pointer-events-none absolute inset-0 z-local-1 [background:linear-gradient(to_top,var(--bg)_2%,color-mix(in_srgb,var(--bg)_60%,transparent)_42%,transparent_82%),linear-gradient(100deg,color-mix(in_srgb,var(--bg)_82%,transparent)_6%,color-mix(in_srgb,var(--bg)_20%,transparent)_48%,transparent_70%),radial-gradient(120%_120%_at_90%_6%,color-mix(in_srgb,var(--ghue)_18%,transparent),transparent_52%)]" />
      <div aria-hidden className="absolute inset-0 z-local-1 scanlines" />
      <Icon name={isServer ? "globe" : "trophy"} size={320} className="pointer-events-none absolute right-[-1.875rem] top-[-1.25rem] z-local-1 text-[var(--ghue)] opacity-[0.13]" />

      <div className="relative z-local-2 max-w-[62.5rem] px-[clamp(1.375rem,3.2vw,2.5rem)] pb-[1.625rem] pt-10">
        <div className="mb-4 flex flex-wrap items-center gap-3.5">
          <EventStatusChip status={status} label={t(`status.${status}`)} size="lg" />
          {status === "upcoming" && event.startDate && <Countdown date={event.startDate} />}
          {event.gameName && (
            <span className={cn(CAPTION_11, "inline-flex items-center gap-2 text-txt-muted")}>
              <span className="grid h-[1.625rem] w-[1.625rem] flex-none place-items-center border-[1.5px] border-solid border-[color-mix(in_srgb,var(--ghue)_55%,var(--line-2))] bg-[color-mix(in_srgb,var(--ghue)_14%,var(--bg))] text-[var(--ghue)] cut-seal cut-seal-edge seal-4 [--cut-w:1.5px] [--cut-line:color-mix(in_srgb,var(--ghue)_55%,var(--line-2))]">
                <Icon name="gamepad" size={13} />
              </span>
              {event.gameName}
            </span>
          )}
          {/* [deferred] organizer — not in the events model; shown only when supplied */}
          {event.organizer && <EventOrganizer organizer={event.organizer} />}
        </div>
        <Title className="text-[clamp(2.75rem,5.4vw,5.125rem)]/[0.9]">{event.title}</Title>
        {event.description && (
          <p className="mt-3.5 max-w-[66ch] font-body text-18/[1.55] text-txt-muted text-pretty">{event.description}</p>
        )}
        {children && <div className="mt-[1.375rem] flex flex-wrap gap-3">{children}</div>}
      </div>
    </div>
  )
}
