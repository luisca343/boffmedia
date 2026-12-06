"use client"

import * as React from "react"
import { useVgcNav } from "../../routing";
import { useVgcT } from "../../i18n";
import { cn } from "@boffmedia/ui/cn"
import { Badge, CAPTION, CARD_HIT, Icon, IconButton, type IconName } from "@boffmedia/ui"
import { TrSprite, trFmtDate } from "./ui/tr-ui"
import type { Session, TeamPreset } from "../../tracker-core/types"
import type { SessionSummary } from "./useSessionSummaries"

export function TrSessionRow({
  session,
  summary,
  preset,
  onDuplicate,
  onArchive,
  onUnarchive,
  onDelete,
}: {
  session: Session
  summary?: SessionSummary
  preset?: TeamPreset
  onDuplicate: () => void
  onArchive?: () => void
  onUnarchive?: () => void
  onDelete: () => void
}) {
  const t = useVgcT("tracker")
  const router = useVgcNav();
  const isTour = session.type === "tournament"
  const archived = !!session.archivedAt
  const href = `/pokemon/vgc/tracker/${session.id}`
  const go = () => router.push(href)
  const titleId = React.useId()

  const leftBorder = archived ? "border-l-line-2" : isTour ? "border-l-warn" : "border-l-accent"

  return (
    <div className="group relative">
      <div
        className={cn(
          "relative isolate flex w-full min-w-0 items-center gap-[0.8125rem] border border-solid border-line border-l-[3px] bg-panel px-[0.875rem] py-[0.6875rem] text-left transition-[border-color,background] duration-fast ease-std",
          "hover:border-line-2 hover:bg-panel-2",
          leftBorder,
          archived && "opacity-65",
        )}
      >
        {/* The one real control over the row: Enter and Space come from the native button. */}
        <button type="button" className={CARD_HIT} aria-labelledby={titleId} onClick={go} />
        <span
          className={cn("cut-tag cut-tag-edge chamfer-8", "grid h-8 w-8 flex-none place-items-center border border-solid",
            isTour
              ? "border-[color-mix(in_srgb,var(--warn)_45%,transparent)] bg-warn-soft text-warn"
              : "border-accent-line bg-accent-soft text-accent-bright",
          )}
        >
          <Icon name={isTour ? "trophy" : "sword"} size={15} />
        </span>

        <span className="grid min-w-0 flex-1 gap-[3px]">
          <span className="flex min-w-0 flex-wrap items-center gap-2">
            <b id={titleId} className="font-display text-15 font-bold uppercase leading-[1.1] tracking-text">{session.label}</b>
            <Badge>{session.format}</Badge>
            {isTour && <Badge tone="warn">{t("sessionType.tournament")}</Badge>}
            {archived && <Badge>{t("archive.badge")}</Badge>}
          </span>
          <span className="flex flex-wrap items-center gap-2 font-mono text-11 font-medium leading-[1.3] text-txt-dim">
            {trFmtDate(session.startedAt)} · {session.regulationId}
            {preset && (
              <span className="inline-flex items-center gap-1 text-txt-muted">
                <Icon name="layers" size={10} />
                {preset.name}
              </span>
            )}
          </span>
        </span>

        {preset && (
          <span className="hidden flex-none gap-px sm:flex">
            {preset.slots.slice(0, 6).map((s) => (
              <TrSprite key={s.slotIndex} name={s.speciesName} size={24} />
            ))}
          </span>
        )}

        <Record session={session} summary={summary} />
        <Icon name="chevronRight" size={16} className="flex-none text-txt-dim" />
      </div>

      {/* Hover actions — kept out of the click target */}
      <div className="absolute right-[2.625rem] top-1/2 flex -translate-y-1/2 items-center gap-1 opacity-0 transition-opacity duration-fast group-focus-within:opacity-100 group-hover:opacity-100">
        <ActionBtn icon="copy" label={t("buttons.duplicate")} onClick={onDuplicate} />
        {archived ? (
          <ActionBtn icon="refresh" label={t("buttons.unarchive")} onClick={onUnarchive} />
        ) : (
          <ActionBtn icon="inbox" label={t("buttons.archive")} onClick={onArchive} />
        )}
        <ActionBtn icon="trash" label={t("buttons.delete")} danger onClick={onDelete} />
      </div>
    </div>
  )
}

function ActionBtn({ icon, label, onClick, danger }: { icon: IconName; label: string; onClick?: () => void; danger?: boolean }) {
  return (
    <IconButton
      name={icon}
      aria-label={label}
      size="sm"
      voice="quiet"
      variant="ghost"
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        onClick?.()
      }}
      className={cn(danger && "hover:text-bad hover:[--cut-line:var(--bad)]")}
    />
  )
}

function Record({ session, summary }: { session: Session; summary?: SessionSummary }) {
  const t = useVgcT("tracker")
  if (!summary) return <span className="w-10 flex-none" />
  if (summary.type === "tournament") {
    return (
      <span className="flex flex-none items-baseline gap-[3px] font-mono text-16 font-bold leading-none">
        <b className="text-ok">{summary.seriesWins}</b>–<b className="text-bad">{summary.seriesLosses}</b>
        <i className={cn(CAPTION, "font-medium not-italic text-txt-dim")}>
          {t("tournament.seriesUnit")}
        </i>
      </span>
    )
  }
  return (
    <span className="flex flex-none items-baseline gap-[3px] font-mono text-16 font-bold leading-none">
      <b className="text-ok">{summary.wins}</b>–<b className="text-bad">{summary.losses}</b>
      {summary.draws > 0 && (
        <i className={cn(CAPTION, "font-medium not-italic text-txt-dim")}>
          ·{summary.draws}{t("result.drawShort")}
        </i>
      )}
      {summary.eloCurrent != null && (
        <span className="ml-[0.4375rem] inline-flex items-center gap-[3px] font-mono text-11 font-semibold leading-none text-accent-bright">
          <Icon name="trending" size={11} />
          {summary.eloCurrent}
        </span>
      )}
    </span>
  )
}
