"use client"

import Link from "next/link"
import { useFormatter, useTranslations } from "next-intl"
import { PaperTabs } from "./QuestPaper"
import { formatTimeLeft, type BoardEvent } from "../_utils/events"

/** At most this many notices hang at once; the rest are a «+N». */
export const MAX_NOTICES = 2

const closes = (event: Pick<BoardEvent, "closesAt">) => new Date(event.closesAt).getTime()

/**
 * The event notice (design: Ruta.html, the lilac sheet under the purple band): which event is open, how
 * many quests it marks and when it closes. One per open event, soonest to close first, two at most; the
 * rest are counted in a «+N» slip. Hangs on En ruta (with «Verlas», which goes to the board) and on El Tablón.
 */
export function EventNotices({ events, now, boardHref }: { events: BoardEvent[]; now: number; boardHref?: string }) {
  const t = useTranslations("misiones.event")
  const format = useFormatter()
  if (events.length === 0) return null

  const ordered = [...events].sort((a, b) => closes(a) - closes(b))
  const shown = ordered.slice(0, MAX_NOTICES)
  const hidden = ordered.slice(MAX_NOTICES)
  const more = hidden.length
  const units = { d: t("units.d"), h: t("units.h"), min: t("units.min") }

  return (
    <div className="flex flex-wrap items-start gap-x-6 gap-y-5">
      {shown.map((event, index) => (
        <section
          key={event.id}
          aria-label={t("notice.label", { event: event.title })}
          data-event-notice={event.id}
          className={`ms-pp ms-papel-lila min-w-0 max-w-[26rem] flex-[1_1_17rem] ${index % 2 === 0 ? "ms-rC" : "ms-rA"}`}
        >
          <span aria-hidden="true" className="ms-clavo ms-pin-azul ms-pin-i" />
          <span aria-hidden="true" className="ms-clavo ms-pin-azul ms-pin-d" />
          <div className="ms-pp-b">
            <h2 className="ms-lab border-b-2 border-solid border-[#EBD9A8] bg-[#4B2E78] px-3.5 pb-1.5 pt-2 text-[#F6EEFF]">{event.title}</h2>
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <p className="min-w-0 text-[15px] leading-tight">
                {t("notice.quests", { count: event.questIds.length })}
                <br />
                <strong className="ms-evt-time">
                  {t("notice.ends", {
                    date: format.dateTime(new Date(event.closesAt), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
                    time: formatTimeLeft(event.closesAt, now, units),
                  })}
                </strong>
              </p>
              {boardHref ? (
                <Link href={boardHref} className="ms-btn ms-btn-line flex-none">
                  {t("notice.view")}
                </Link>
              ) : null}
            </div>
            <PaperTabs className="!mx-0" />
          </div>
        </section>
      ))}
      {more > 0 && (
        <p className="ms-tira" data-event-more>
          {t("notice.more", { count: more, names: hidden.map((event) => event.title).join(", ") })}
        </p>
      )}
    </div>
  )
}
