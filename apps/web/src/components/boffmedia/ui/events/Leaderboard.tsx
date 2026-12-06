"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Avatar, CAPTION, DkTable, type DkColumn } from "@boffmedia/ui"
import { PlayerChip } from "@/components/boffmedia/ui/community/PlayerChip"
import { evHue, evNum, type PlayerLike } from "./events-util"

// Ranking pieces reused across the global leaderboard, the game page and the
// event detail: Podium (top 3), LeaderTable (with a «you» highlight), PlayerLine
// (compact list) and ParticipantStack (stacked avatars). Mirror eventos.css.
// [deferred] — fed by demo rows until the ranking API exists.

// The -edge classes ride along with the shape: every branch that draws a border
// sets --cut-line beside it, and a filled branch simply leaves the stroke
// invisible against its own fill.
// Below 560px the table keeps rank, player, medals and points; game and
// achievements drop out instead of making the board scroll sideways.
const HIDE_NARROW = "max-[560px]:hidden"
// DkTable's `td` rule outranks classes on the <td> itself, so the figures
// carry their type on an inner span.
const NUM_CELL = "font-mono text-14/none font-medium"
const CUT_RANK = "cut-seal cut-seal-edge seal-4"
const CUT_PLACE = "cut-seal cut-seal-edge seal-8"
const CUT_POD = "cut-corner cut-corner-edge corner-16"
const CUT_MORE = "cut-seal cut-seal-edge seal-8"

// ── ParticipantStack — grupo de avatares apilados ────────────────────────────
export function ParticipantStack({ players, max = 8, size = 38 }: { players: PlayerLike[]; max?: number; size?: number }) {
  const shown = players.slice(0, max)
  const extra = players.length - shown.length
  return (
    <div className="flex items-center">
      {shown.map((p, i) => (
        <span
          key={p.userId ?? i}
          className="relative -ml-2.5 grid flex-none place-items-center first:ml-0"
          style={{ width: size, height: size, zIndex: shown.length - i }}
        >
          <Avatar className="!h-full !w-full border-line-2 shadow-[0_0_0_2px_var(--panel)]">{p.avatar}</Avatar>
        </span>
      ))}
      {extra > 0 && (
        <span
          className={cn(
            "-ml-2.5 grid flex-none place-items-center border border-solid border-accent-line [--cut-line:var(--accent-line)] bg-panel-2 font-mono text-12/none font-bold text-accent shadow-[0_0_0_2px_var(--panel)]",
            CUT_MORE,
          )}
          style={{ width: size, height: size }}
        >
          +{extra}
        </span>
      )}
    </div>
  )
}

// ── LeaderTable — tabla de clasificación reutilizable ────────────────────────
export function LeaderTable({
  players,
  showGame = true,
  highlight,
  offset = 0,
}: {
  players: PlayerLike[]
  showGame?: boolean
  /** userId of the viewer's row, highlighted in its row and on the player chip. */
  highlight?: number | null
  offset?: number
}) {
  const t = useTranslations("events")
  const tLb = useTranslations("leaderboard")
  const columns: DkColumn[] = [
    { key: "rank", label: t("detail.colRank"), w: "3.5rem", align: "center" },
    { key: "player", label: t("detail.colPlayer") },
    ...(showGame ? [{ key: "game", label: t("detail.colGame"), className: HIDE_NARROW } as DkColumn] : []),
    { key: "ach", label: t("detail.colAchievements"), align: "center", className: HIDE_NARROW },
    { key: "medals", label: t("detail.colMedals"), align: "center", className: HIDE_NARROW },
    { key: "pts", label: t("detail.colPoints"), align: "right" },
  ]
  return (
    <DkTable columns={columns} minWidth="17rem">
      <tbody>
        {players.map((p, i) => {
          const rank = offset + i + 1
          const me = highlight === p.userId
          const rankCls =
            rank === 1
              ? cn("bg-accent text-accent-ink [--cut-line:var(--accent)]", CUT_RANK)
              : rank === 2
                ? cn("border border-solid border-line-2 [--cut-line:var(--line-2)] bg-panel-2 text-txt", CUT_RANK)
                : rank === 3
                  ? cn("border border-solid border-accent-line [--cut-line:var(--accent-line)] text-accent", CUT_RANK)
                  : ""
          return (
            <tr
              key={p.userId}
              aria-current={me ? "true" : undefined}
              className={cn(
                "transition-colors duration-fast hover:bg-panel-2",
                rank <= 3 && "bg-[linear-gradient(90deg,var(--accent-soft),transparent_45%)]",
                me && "bg-[color-mix(in_srgb,var(--accent)_14%,var(--panel))] shadow-[inset_3px_0_0_var(--accent)]",
              )}
            >
              <td className="text-center">
                <span className={cn("inline-grid size-control-sm place-items-center font-display text-18/none font-extrabold italic text-txt-muted", rankCls)}>
                  {rank}
                </span>
              </td>
              <td>
                <PlayerChip name={p.nickname} size="md" isYou={me} youLabel={tLb("you")} podium={rank <= 3} />
              </td>
              {showGame && (
                <td className={HIDE_NARROW}>
                  <span
                    style={{ ["--ghue" as string]: evHue(p.hue) }}
                    className={cn(CAPTION, "inline-block border border-solid border-[color:color-mix(in_srgb,var(--ghue)_45%,var(--line))] px-2 py-[0.3125rem] text-[color:var(--ghue)]")}
                  >
                    {p.gameShort || "—"}
                  </span>
                </td>
              )}
              <td className={cn("text-center", HIDE_NARROW)}>
                <span className={NUM_CELL}>{p.achievementCount}</span>
              </td>
              <td className={cn("text-center", HIDE_NARROW)}>
                <span className={NUM_CELL}>{p.medalCount}</span>
              </td>
              <td className="text-right">
                <span className="font-mono text-15/none font-semibold">{evNum(p.totalPoints)}</span>
              </td>
            </tr>
          )
        })}
      </tbody>
    </DkTable>
  )
}

// ── PlayerLine — fila compacta de jugador ────────────────────────────────────
export function PlayerLine({ player, rank }: { player: PlayerLike; rank: number }) {
  const t = useTranslations("events")
  const top = rank <= 3
  return (
    <div
      className={cn(
        "flex items-center gap-[0.875rem] border border-solid bg-panel px-4 py-[0.6875rem]",
        top ? "border-accent-line bg-[linear-gradient(90deg,var(--accent-soft),transparent_60%)]" : "border-line",
      )}
    >
      <span className={cn("w-[1.875rem] flex-none font-display text-22/none font-extrabold italic", top ? "text-accent" : "text-txt-muted")}>{String(rank).padStart(2, "0")}</span>
      <PlayerChip
        name={player.nickname}
        size="md"
        podium={top}
        sub={t("detail.playerLineMeta", { medals: player.medalCount, achievements: player.achievementCount })}
        className="flex-1"
      />
      <span className="ml-auto flex-none font-mono text-15/none font-semibold">
        {evNum(player.totalPoints)}
        <small className="ml-1 text-10 text-txt-muted">{t("detail.ptsShort")}</small>
      </span>
    </div>
  )
}

// ── Podium — top 3 en podio (2 · 1 · 3) ──────────────────────────────────────
export function Podium({ players }: { players: PlayerLike[] }) {
  const t = useTranslations("events")
  const top = players.slice(0, 3)
  const order = [top[1], top[0], top[2]].filter(Boolean) as PlayerLike[]
  return (
    <div className="mx-auto grid max-w-[47.5rem] grid-cols-3 items-end gap-4 max-[720px]:max-w-[23.75rem] max-[720px]:grid-cols-1">
      {order.map((p) => {
        const place = top.indexOf(p) + 1
        const first = place === 1
        return (
          <div
            key={p.userId}
            style={{ ["--ghue" as string]: evHue(p.hue) }}
            className={cn(
              "relative flex flex-col items-center px-4 pb-[1.125rem] pt-[2.875rem] text-center",
              "border border-solid bg-panel",
              first
                ? "border-accent-line [--cut-line:var(--accent-line)] bg-[linear-gradient(to_bottom,var(--accent-soft),var(--panel)_60%)] pt-[3.375rem]"
                : "border-line [--cut-line:var(--line)]",
              CUT_POD,
              "max-[720px]:flex-row max-[720px]:items-center max-[720px]:gap-[0.875rem] max-[720px]:p-4 max-[720px]:text-left",
            )}
          >
            <span
              className={cn(
                "absolute left-1/2 top-3 grid size-control-sm -translate-x-1/2 place-items-center font-display text-18/none font-extrabold italic",
                first ? "bg-accent text-accent-ink [--cut-line:var(--accent)]" : "border border-solid border-line-2 [--cut-line:var(--line-2)] bg-panel-2 text-txt",
                CUT_PLACE,
                "max-[720px]:static max-[720px]:translate-x-0",
              )}
            >
              {place}
            </span>
            <Avatar size="lg" accent ring={first} className="mb-3 max-[720px]:!m-0 max-[720px]:!size-control-lg">
              {p.avatar}
            </Avatar>
            <span className="font-display text-20/[1.05] font-bold uppercase">{p.nickname}</span>
            {p.gameShort && (
              <span className={cn(CAPTION, "mt-1.5 border border-solid border-[color:color-mix(in_srgb,var(--ghue)_45%,var(--line))] px-[0.4375rem] py-1 text-[color:var(--ghue)]")}>
                {p.gameShort}
              </span>
            )}
            <span className={cn("mt-3 font-display font-extrabold italic text-accent max-[720px]:ml-auto max-[720px]:mt-0", first ? "text-32/none" : "text-28/none")}>
              {evNum(p.totalPoints)}
              <small className={cn(CAPTION, "mt-[0.3125rem] block not-italic text-txt-muted [-webkit-text-stroke:0]")}>{t("detail.ptsShort")}</small>
            </span>
            <span
              className={cn(
                "mt-4 block h-1 w-full max-[720px]:hidden",
                first ? "bg-accent opacity-100 max-[720px]:h-1.5" : "bg-[color:var(--ghue)] opacity-50",
                first && "h-1.5",
              )}
              aria-hidden="true"
            />
          </div>
        )
      })}
    </div>
  )
}
